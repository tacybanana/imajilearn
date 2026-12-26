package ops

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
)

var errNPSNTaken = httpx.Fail(http.StatusConflict, "NPSN_TAKEN", "NPSN ini sudah terverifikasi untuk sekolah lain. Cabut verifikasi sekolah itu lebih dulu bila memang keliru.")

type NPSNProof struct {
	SchoolID    string    `json:"schoolId" format:"uuid"`
	School      string    `json:"school"`
	District    string    `json:"district"`
	NPSN        string    `json:"npsn"`
	SentBy      string    `json:"sentBy"`
	SubmittedAt time.Time `json:"submittedAt" doc:"Kirim kembali saat memutuskan, supaya bukti yang baru diganti tidak ikut diputuskan"`
	Type        string    `json:"type" enum:"application/pdf,image/jpeg,image/png"`
	Size        int       `json:"size"`
	Rival       string    `json:"rival" doc:"Sekolah lain yang sudah terverifikasi dengan NPSN ini"`
}

type npsnProofs struct {
	Items []NPSNProof `json:"items"`
}

func (s *Service) registerNPSN() {
	huma.Register(s.api, s.op("listNpsnProofs", http.MethodGet, "/platform/npsn-proofs", "Bukti NPSN yang menunggu, terlama lebih dulu"),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[npsnProofs], error) {
			rows, err := s.pool.Query(ctx, `select s.id, s.name, s.district, p.npsn, a.name, p.submitted_at, p.type, octet_length(p.body),
					coalesce((select r.name from schools r where r.npsn = p.npsn and r.npsn_verified_at is not null and r.id <> s.id), '')
				from npsn_proofs p join schools s on s.id = p.school_id join accounts a on a.id = p.submitted_by where p.status = 'pending' order by p.submitted_at limit 50`)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[NPSNProof])
			return httpx.OK(npsnProofs{Items: items}), err
		})

	type SchoolPath struct {
		ID string `path:"id" format:"uuid"`
	}
	huma.Register(s.api, s.op("downloadNpsnProof", http.MethodGet, "/platform/npsn-proofs/{id}/file", "Unduh bukti NPSN satu sekolah"),
		func(ctx context.Context, in *SchoolPath) (*httpx.File, error) {
			var npsn, kind string
			var body []byte
			err := s.pool.QueryRow(ctx, `select npsn, type, body from npsn_proofs where school_id = $1 and status = 'pending'`, in.ID).Scan(&npsn, &kind, &body)
			if errors.Is(err, pgx.ErrNoRows) {
				err = errHidden
			}
			if err != nil {
				return nil, err
			}
			ending := map[string]string{"application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png"}[kind]
			return httpx.Attachment("Bukti_NPSN_"+npsn+ending, kind, body), nil
		})

	type decisionInput struct {
		SchoolPath
		Body struct {
			Approve     bool      `json:"approve"`
			Reason      string    `json:"reason,omitempty" maxLength:"300" doc:"Wajib saat menolak. Dibaca admin sekolah"`
			SubmittedAt time.Time `json:"submittedAt"`
		}
	}
	huma.Register(s.api, s.op("decideNpsnProof", http.MethodPost, "/platform/npsn-proofs/{id}/decision", "Setujui atau tolak bukti NPSN. Berkasnya langsung dihapus"),
		func(ctx context.Context, in *decisionInput) (*struct{}, error) {
			reason := strings.TrimSpace(in.Body.Reason)
			if !in.Body.Approve && reason == "" {
				return nil, httpx.FailField("reason", "Tulis alasan supaya sekolah tahu apa yang perlu diperbaiki.")
			}
			err := accounts.Change(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) error {
				if err := lockSchool(ctx, tx, in.ID); err != nil {
					return err
				}
				var npsn string
				err := tx.QueryRow(ctx, `select npsn from npsn_proofs where school_id = $1 and status = 'pending' and submitted_at = $2`, in.ID, in.Body.SubmittedAt).Scan(&npsn)
				if errors.Is(err, pgx.ErrNoRows) {
					return httpx.ErrVersion
				}
				if err != nil {
					return err
				}
				if !in.Body.Approve {
					if _, err := tx.Exec(ctx, `update npsn_proofs set status = 'rejected', reason = $2, body = null, file_name = '' where school_id = $1`, in.ID, reason); err != nil {
						return err
					}
					return note(ctx, tx, me.ID, &in.ID, "npsn.rejected", map[string]any{}, map[string]any{})
				}
				if _, err := tx.Exec(ctx, `update schools set npsn_verified_at = now() where id = $1`, in.ID); err != nil {
					return err
				}
				if _, err := tx.Exec(ctx, `delete from npsn_proofs where school_id = $1`, in.ID); err != nil {
					return err
				}
				return note(ctx, tx, me.ID, &in.ID, "npsn.approved", map[string]any{}, map[string]any{})
			})
			if db.IsUnique(err, "schools_verified_npsn") {
				err = errNPSNTaken
			}
			if err != nil {
				return nil, err
			}
			if in.Body.Approve {
				s.tellSchool(ctx, in.ID, "NPSN sekolah terverifikasi", "Bukti NPSN sudah diperiksa dan disetujui. NPSN sekarang tampil di kop dan laporan sekolah.")
			} else {
				s.tellSchool(ctx, in.ID, "Bukti NPSN belum dapat diterima", "Alasannya: "+reason+" Kirim bukti baru dari halaman Pengaturan.")
			}
			return nil, nil
		})

	huma.Register(s.api, s.op("revokeNpsn", http.MethodDelete, "/platform/schools/{id}/npsn-verification", "Cabut verifikasi NPSN, misalnya setelah sengketa"),
		func(ctx context.Context, in *SchoolPath) (*struct{}, error) {
			err := accounts.Change(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) error {
				if err := lockSchool(ctx, tx, in.ID); err != nil {
					return err
				}
				tag, err := tx.Exec(ctx, `update schools set npsn_verified_at = null where id = $1 and npsn_verified_at is not null`, in.ID)
				if err != nil {
					return err
				}
				if tag.RowsAffected() == 0 {
					return httpx.ErrVersion
				}
				return note(ctx, tx, me.ID, &in.ID, "npsn.revoked", map[string]any{}, map[string]any{})
			})
			if err != nil {
				return nil, err
			}
			s.tellSchool(ctx, in.ID, "Verifikasi NPSN dicabut", "NPSN tidak lagi tampil di kop dan laporan. Kirim bukti baru dari halaman Pengaturan bila NPSN ini memang milik sekolahmu.")
			return nil, nil
		})
}

func lockSchool(ctx context.Context, tx pgx.Tx, id string) error {
	tag, err := tx.Exec(ctx, `select 1 from schools where id = $1 for no key update`, id)
	if err == nil && tag.RowsAffected() == 0 {
		err = errHidden
	}
	return err
}

// tellSchool mails the admins of a school. The decision is already saved, so a mail failure only goes to the log.
func (s *Service) tellSchool(ctx context.Context, schoolID, subject, text string) {
	rows, err := s.pool.Query(ctx, `select a.email from memberships m join accounts a on a.id = m.account_id where m.school_id = $1 and m.role = 'ADMIN' and m.ended_at is null`, schoolID)
	var emails []string
	if err == nil {
		emails, err = pgx.CollectRows(rows, pgx.RowTo[string])
	}
	for _, email := range emails {
		err = errors.Join(err, s.mail.Send(ctx, mail.Compose(email, "npsn/"+schoolID+"/"+time.Now().UTC().Format(time.RFC3339), subject, []string{text}, "Buka Pengaturan", s.cfg.SchoolOrigin+"/pengaturan")))
	}
	if err != nil {
		slog.Error("npsn mail failed", "requestId", httpx.RequestID(ctx), "error", err)
	}
}
