package schools

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"path"
	"slices"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
)

const proofLimit = 5 << 20

var (
	proofTypes = []string{"application/pdf", "image/jpeg", "image/png"}

	errNPSNMissing  = httpx.Fail(http.StatusConflict, "NPSN_MISSING", "Isi dan simpan NPSN sebelum mengirim bukti.")
	errNPSNVerified = httpx.Fail(http.StatusConflict, "NPSN_VERIFIED", "NPSN sekolah ini sudah terverifikasi.")
)

// npsnSQL is the state of the number of school s, and what the school was told about a refused proof.
const npsnSQL = `case when s.npsn is null then 'missing' when s.npsn_verified_at is not null then 'verified'
	else coalesce((select p.status from npsn_proofs p where p.school_id = s.id), 'unverified') end, coalesce((select p.reason from npsn_proofs p where p.school_id = s.id), '')`

// npsnFree refuses a number that is verified for another school. An unverified one stays free, so nobody can keep a school out by typing its number first.
func npsnFree(ctx context.Context, q db.Q, npsn, schoolID string) error {
	var taken bool
	err := q.QueryRow(ctx, `select exists (select 1 from schools where npsn = $1 and npsn_verified_at is not null and id::text <> $2)`, npsn, schoolID).Scan(&taken)
	if err == nil && taken {
		err = httpx.FailField("npsn", "NPSN ini sudah terverifikasi untuk sekolah lain. Minta undangan ke admin sekolah itu.")
	}
	return err
}

func (s *Service) registerNPSN() {
	type proofForm struct {
		File huma.FormFile `form:"file" required:"true"`
	}
	type proofInput struct {
		RawBody huma.MultipartFormFiles[proofForm]
	}
	submit := httpx.Upload(s.Op("submitNpsnProof", http.MethodPost, "/school/npsn-proof", "Kirim bukti NPSN berupa PDF, JPG, atau PNG hingga 5 MB. Bukti lama diganti", AdminsPaid), proofLimit)
	huma.Register(s.api, submit, func(ctx context.Context, in *proofInput) (out *httpx.Out[School], err error) {
		file := in.RawBody.Data().File
		// An open file cannot be removed after the request on every system.
		defer file.Close()
		if err := httpx.Limit(ctx, s.pool, "npsn-proof", From(ctx).SchoolID, 10, 24*time.Hour); err != nil {
			return nil, err
		}
		body, err := io.ReadAll(io.LimitReader(file, proofLimit+1))
		if err != nil {
			return nil, err
		}
		if len(body) > proofLimit {
			return nil, httpx.FailField("file", "Ukuran berkas paling besar 5 MB.")
		}
		// The content decides, because the name and the type come from the sender.
		kind := http.DetectContentType(body)
		if !slices.Contains(proofTypes, kind) {
			return nil, httpx.FailField("file", "Kirim berkas PDF, JPG, atau PNG.")
		}
		name := []rune(path.Base(strings.ReplaceAll(file.Filename, `\`, "/")))
		var school, npsn string
		err = s.Change(ctx, AdminsPaid, func(tx pgx.Tx, m Member) error {
			var number *string
			var verified bool
			if err := tx.QueryRow(ctx, `select name, npsn, npsn_verified_at is not null from schools where id = $1`, m.SchoolID).Scan(&school, &number, &verified); err != nil {
				return err
			}
			switch {
			case number == nil:
				return errNPSNMissing
			case verified:
				return errNPSNVerified
			}
			npsn = *number
			if err := npsnFree(ctx, tx, npsn, m.SchoolID); err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, `insert into npsn_proofs (school_id, npsn, submitted_by, file_name, type, body) values ($1, $2, $3, $4, $5, $6)
				on conflict (school_id) do update set npsn = excluded.npsn, submitted_by = excluded.submitted_by, submitted_at = now(), status = 'pending', reason = '',
					file_name = excluded.file_name, type = excluded.type, body = excluded.body`,
				m.SchoolID, npsn, m.Account.ID, string(name[:min(len(name), 200)]), kind, body); err != nil {
				return err
			}
			if err := Log(ctx, tx, m, "npsn.proof_sent", nil); err != nil {
				return err
			}
			var err error
			out, err = s.read(ctx, tx, m)
			return err
		})
		if err != nil {
			return nil, err
		}
		s.tellPlatform(ctx, school, npsn, From(ctx).SchoolID)
		return out, nil
	})
}

// tellPlatform mails the Super Admins, who otherwise would not know that somebody waits.
func (s *Service) tellPlatform(ctx context.Context, school, npsn, schoolID string) {
	rows, err := s.pool.Query(ctx, `select email from accounts where id::text = any($1)`, s.cfg.PlatformAdmins)
	var emails []string
	if err == nil {
		emails, err = pgx.CollectRows(rows, pgx.RowTo[string])
	}
	for _, email := range emails {
		err = errors.Join(err, s.mail.Send(ctx, mail.Compose(email, "npsn-proof/"+schoolID+"/"+time.Now().UTC().Format(time.RFC3339), "Bukti NPSN menunggu diperiksa",
			[]string{school + " mengirim bukti untuk NPSN " + npsn + "."}, "Buka Operasional", s.cfg.SchoolOrigin+"/super-admin/operasional")))
	}
	if err != nil {
		slog.Error("npsn proof notice failed", "requestId", httpx.RequestID(ctx), "error", err)
	}
}
