package review

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
)

var (
	errNote       = httpx.Fail(http.StatusNotFound, "NOTE_NOT_FOUND", "Catatan supervisi tidak ditemukan.")
	errNoteShared = httpx.Fail(http.StatusConflict, "NOTE_SHARED", "Catatan ini sudah dibagikan.")
	errNoteRead   = httpx.Fail(http.StatusConflict, "NOTE_ACKNOWLEDGED", "Catatan ini sudah ditandai dibaca.")
	errTeacher    = httpx.FailField("teacherId", "Pilih guru yang masih aktif.")
	errOtherWork  = httpx.FailField("submissionId", "Pilih perangkat yang diajukan guru tersebut.")
)

type SupervisionNote struct {
	ID             string     `json:"id" format:"uuid"`
	TeacherID      string     `json:"teacherId" format:"uuid"`
	Teacher        string     `json:"teacher"`
	Author         string     `json:"author"`
	SubmissionID   *string    `json:"submissionId" format:"uuid"`
	Submission     string     `json:"submission" doc:"Judul perangkat yang dibahas, kosong bila tidak ada"`
	Focus          string     `json:"focus" enum:"PLANNING,DELIVERY,ASSESSMENT"`
	Findings       string     `json:"findings"`
	FollowUp       string     `json:"followUp"`
	Reply          string     `json:"reply"`
	Status         string     `json:"status" enum:"DRAFT,SHARED,ACKNOWLEDGED"`
	CreatedAt      time.Time  `json:"createdAt"`
	SharedAt       *time.Time `json:"sharedAt"`
	AcknowledgedAt *time.Time `json:"acknowledgedAt"`
}

const noteSQL = `select n.id, n.teacher_id, t.name, w.name, n.submission_id, coalesce(f.title, ''), n.focus, n.findings, n.follow_up, n.reply,
		case when n.acknowledged_at is not null then 'ACKNOWLEDGED' when n.shared_at is not null then 'SHARED' else 'DRAFT' end, n.created_at, n.shared_at, n.acknowledged_at
	from supervision_notes n join memberships tm on tm.id = n.teacher_id join accounts t on t.id = tm.account_id
	join memberships wm on wm.id = n.author_id join accounts w on w.id = wm.account_id left join frozen_copies f on f.id = n.submission_id where n.school_id = $1 `

// visible keeps a draft with its author. Teachers only see what was shared about themselves. The caller gets the same 404 in every other case.
func visible(m schools.Member) string {
	switch m.Role {
	case schools.Admin:
		return `and (n.shared_at is not null or n.author_id = $2) `
	case schools.Operator:
		return `and (n.shared_at is not null and $2::uuid is not null) `
	}
	return `and n.shared_at is not null and n.teacher_id = $2 `
}

func oneNote(ctx context.Context, q db.Q, m schools.Member, id string) (SupervisionNote, error) {
	rows, err := q.Query(ctx, noteSQL+visible(m)+`and n.id = $3`, m.SchoolID, m.ID, id)
	if err != nil {
		return SupervisionNote{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[SupervisionNote])
	if errors.Is(err, pgx.ErrNoRows) {
		err = errNote
	}
	return v, err
}

type supervisionNotes struct {
	Items []SupervisionNote `json:"items"`
}

var teachers = schools.Rule{Roles: []string{schools.Teacher}}

func (s *Service) registerNotes() {
	huma.Register(s.api, s.sch.Op("listNotes", http.MethodGet, "/school/notes", "Catatan supervisi. Draf hanya terlihat penulisnya", schools.Members),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[supervisionNotes], error) {
			m := schools.From(ctx)
			rows, err := s.pool.Query(ctx, noteSQL+visible(m)+`order by n.created_at desc, n.id limit $3`, m.SchoolID, m.ID, listLimit)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[SupervisionNote])
			return httpx.OK(supervisionNotes{Items: items}), err
		})

	type createInput struct {
		Body struct {
			ID           string `json:"id" format:"uuid"`
			TeacherID    string `json:"teacherId" format:"uuid" doc:"Keanggotaan guru"`
			SubmissionID string `json:"submissionId,omitempty" format:"uuid"`
			Focus        string `json:"focus" enum:"PLANNING,DELIVERY,ASSESSMENT"`
			Findings     string `json:"findings" minLength:"1" maxLength:"4000"`
			FollowUp     string `json:"followUp" maxLength:"2000"`
		}
	}
	huma.Register(s.api, s.sch.Op("draftNote", http.MethodPost, "/school/notes", "Simpan catatan supervisi sebagai draf", schools.Admins),
		func(ctx context.Context, in *createInput) (*httpx.Out[SupervisionNote], error) {
			if err := httpx.Limit(ctx, s.pool, "note", schools.From(ctx).ID, 300, 24*time.Hour); err != nil {
				return nil, err
			}
			b := in.Body
			b.Findings, b.FollowUp = strings.TrimSpace(b.Findings), strings.TrimSpace(b.FollowUp)
			if b.Findings == "" {
				return nil, httpx.FailField("findings", "Isi temuan.")
			}
			return s.changeNote(ctx, schools.Admins, b.ID, func(tx pgx.Tx, m schools.Member) error {
				var active, theirs bool
				if err := tx.QueryRow(ctx, `select exists (select 1 from memberships where id = $1 and school_id = $2 and role = 'TEACHER' and ended_at is null),
						exists (select 1 from submissions x join frozen_copies f on f.id = x.id where x.id::text = $3 and f.owner_id = $1 and x.withdrawn_at is null)`,
					b.TeacherID, m.SchoolID, b.SubmissionID).Scan(&active, &theirs); err != nil {
					return err
				}
				if !active {
					return errTeacher
				}
				if b.SubmissionID != "" && !theirs {
					return errOtherWork
				}
				tag, err := tx.Exec(ctx, `insert into supervision_notes (id, school_id, teacher_id, author_id, submission_id, academic_year, semester, focus, findings, follow_up)
					select $1, id, $3, $4, nullif($5, '')::uuid, academic_year, semester, $6, $7, $8 from schools where id = $2 on conflict (id) do nothing`,
					b.ID, m.SchoolID, b.TeacherID, m.ID, b.SubmissionID, b.Focus, b.Findings, b.FollowUp)
				if err != nil || tag.RowsAffected() == 0 {
					return err
				}
				return schools.Log(ctx, tx, m, "note.drafted", &b.ID)
			})
		})

	huma.Register(s.api, s.sch.Op("shareNote", http.MethodPost, "/school/notes/{id}/share", "Bagikan draf ke gurunya. Setelah itu isinya terkunci", schools.Admins),
		func(ctx context.Context, in *IDPath) (*httpx.Out[SupervisionNote], error) {
			return s.changeNote(ctx, schools.Admins, in.ID, func(tx pgx.Tx, m schools.Member) error {
				n, err := oneNote(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				if n.Status != "DRAFT" {
					return errNoteShared
				}
				tag, err := tx.Exec(ctx, `update supervision_notes n set shared_at = now() from memberships t where n.id = $1 and t.id = n.teacher_id and t.ended_at is null`, in.ID)
				if err != nil {
					return err
				}
				if tag.RowsAffected() == 0 {
					return errTeacher
				}
				return schools.Log(ctx, tx, m, "note.shared", &in.ID)
			})
		})

	type replyInput struct {
		IDPath
		Body struct {
			Reply string `json:"reply" maxLength:"2000"`
		}
	}
	huma.Register(s.api, s.sch.Op("acknowledgeNote", http.MethodPost, "/school/notes/{id}/acknowledgement", "Tandai catatan sudah dibaca, dengan tanggapan bila perlu", teachers),
		func(ctx context.Context, in *replyInput) (*httpx.Out[SupervisionNote], error) {
			return s.changeNote(ctx, teachers, in.ID, func(tx pgx.Tx, m schools.Member) error {
				n, err := oneNote(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				if n.Status != "SHARED" {
					return errNoteRead
				}
				if _, err := tx.Exec(ctx, `update supervision_notes set acknowledged_at = now(), reply = $2 where id = $1`, in.ID, strings.TrimSpace(in.Body.Reply)); err != nil {
					return err
				}
				return schools.Log(ctx, tx, m, "note.acknowledged", &in.ID)
			})
		})
}

func (s *Service) changeNote(ctx context.Context, rule schools.Rule, id string, fn func(tx pgx.Tx, m schools.Member) error) (*httpx.Out[SupervisionNote], error) {
	var v SupervisionNote
	err := s.sch.Change(ctx, rule, func(tx pgx.Tx, m schools.Member) (err error) {
		if err = fn(tx, m); err != nil {
			return err
		}
		v, err = oneNote(ctx, tx, m, id)
		return err
	})
	return httpx.OK(v), err
}
