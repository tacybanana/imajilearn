// Package review is what a school sees of its teachers' work: submitted copies, supervision notes, figures, reports and the shared library.
package review

import (
	"context"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
	"github.com/tacybanana/imajilearn/apps/api/internal/studio"
)

type Service struct {
	pool *pgxpool.Pool
	api  huma.API
	sch  *schools.Service
}

func New(pool *pgxpool.Pool, api huma.API, sch *schools.Service) *Service {
	return &Service{pool: pool, api: api, sch: sch}
}

func (s *Service) Register() {
	s.registerSubmissions()
	s.registerNotes()
	s.registerOverview()
	s.registerReports()
	s.registerLibrary()
}

const (
	termSubmissions = 60
	filesLimit      = studio.FilesLimit
	listLimit       = 500
)

var (
	errSubmission      = httpx.Fail(http.StatusNotFound, "SUBMISSION_NOT_FOUND", "Pengajuan tidak ditemukan.")
	errSubmissionLimit = httpx.Fail(http.StatusConflict, "SUBMISSION_LIMIT", "Maksimal 60 pengajuan per semester.")
	errTooLarge        = studio.ErrTooLarge
	errFile            = httpx.Fail(http.StatusNotFound, "FILE_NOT_FOUND", "Berkas tidak ditemukan.")
)

type SchoolSubmission struct {
	ID           string     `json:"id" format:"uuid"`
	TeacherID    string     `json:"teacherId" format:"uuid" doc:"Keanggotaan guru"`
	Teacher      string     `json:"teacher"`
	Kind         string     `json:"kind" enum:"MATERIAL,LKPD,EXAM"`
	Title        string     `json:"title"`
	Subject      string     `json:"subject"`
	Grade        int        `json:"grade" doc:"0 bila tidak dicantumkan"`
	AcademicYear int        `json:"academicYear"`
	Semester     int        `json:"semester" enum:"1,2"`
	SubmittedAt  time.Time  `json:"submittedAt"`
	WithdrawnAt  *time.Time `json:"withdrawnAt"`
}

type SchoolSubmissionDetail struct {
	SchoolSubmission
	Content studio.Copy `json:"content"`
	Files   []string    `json:"files" doc:"Nama gambar dan rekaman yang ikut disimpan"`
}

const submissionSQL = `select f.id, f.owner_id, a.name, f.kind, f.title, f.subject, f.grade, x.academic_year, x.semester, f.created_at, x.withdrawn_at
	from submissions x join frozen_copies f on f.id = x.id join memberships m on m.id = f.owner_id join accounts a on a.id = m.account_id where x.school_id = $1 `

// readable limits staff to what is still handed in. The owner also sees what was withdrawn.
func readable(m schools.Member) string {
	if m.Is(schools.Admin, schools.Operator) {
		return `and (x.withdrawn_at is null or f.owner_id = $2) `
	}
	return `and f.owner_id = $2 `
}

func oneSubmission(ctx context.Context, q db.Q, m schools.Member, id string) (SchoolSubmission, error) {
	rows, err := q.Query(ctx, submissionSQL+readable(m)+`and x.id = $3`, m.SchoolID, m.ID, id)
	if err != nil {
		return SchoolSubmission{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[SchoolSubmission])
	if errors.Is(err, pgx.ErrNoRows) {
		err = errSubmission
	}
	return v, err
}

// keep stores a copy with its files. The same ID again changes nothing and reports false.
func keep(ctx context.Context, tx pgx.Tx, m schools.Member, id, title string, c studio.Copy, files []studio.CopyFile, limit int) (bool, error) {
	size := 0
	for _, f := range files {
		size += len(f.Body)
	}
	if size > limit {
		return false, errTooLarge
	}
	tag, err := tx.Exec(ctx, `insert into frozen_copies (id, school_id, owner_id, kind, title, subject, grade, content) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (id) do nothing`,
		id, m.SchoolID, m.ID, c.Kind, title, c.Subject, c.Grade, c)
	if err != nil || tag.RowsAffected() == 0 {
		return false, err
	}
	for _, f := range files {
		if _, err := tx.Exec(ctx, `insert into frozen_files (copy_id, name, body) values ($1, $2, $3)`, id, f.Name, f.Body); err != nil {
			return false, err
		}
	}
	return true, nil
}

func contentOf(ctx context.Context, q db.Q, id string) (c studio.Copy, files []string, err error) {
	err = q.QueryRow(ctx, `select content, array(select name from frozen_files where copy_id = $1 order by name) from frozen_copies where id = $1`, id).Scan(&c, &files)
	return c, files, err
}

type IDPath struct {
	ID string `path:"id" format:"uuid"`
}

type FilePath struct {
	IDPath
	Name string `path:"name" pattern:"^[a-z0-9-]{1,40}$"`
}

func file(ctx context.Context, q db.Q, in FilePath) (*huma.StreamResponse, error) {
	kind, body, err := studio.FrozenFile(ctx, q, in.ID, in.Name)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, errFile
	}
	if err != nil {
		return nil, err
	}
	return httpx.Playable(kind, body), nil
}

var binary = map[string]*huma.Response{"200": {Description: "Gambar atau rekaman", Content: map[string]*huma.MediaType{"application/octet-stream": {Schema: &huma.Schema{Type: "string", Format: "binary"}}}}}

type schoolSubmissions struct {
	Items []SchoolSubmission `json:"items"`
}

type NewSubmission struct {
	ID           string `json:"id" format:"uuid" doc:"Dibuat klien, sehingga kiriman ulang tidak mengajukan dua kali"`
	Kind         string `json:"kind" enum:"MATERIAL,LKPD,EXAM"`
	SourceID     string `json:"sourceId" format:"uuid"`
	MediaID      string `json:"mediaId,omitempty" format:"uuid" doc:"Untuk materi: hanya media ini beserta teks sumbernya"`
	AcademicYear int    `json:"academicYear" minimum:"2000" maximum:"2100"`
	Semester     int    `json:"semester" enum:"1,2"`
}

func (s *Service) registerSubmissions() {
	huma.Register(s.api, s.sch.Op("listSubmissions", http.MethodGet, "/school/submissions", "Perangkat yang diajukan. Guru hanya melihat miliknya", schools.Members),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[schoolSubmissions], error) {
			m := schools.From(ctx)
			rows, err := s.pool.Query(ctx, submissionSQL+readable(m)+`order by f.created_at desc, f.id limit $3`, m.SchoolID, m.ID, listLimit)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[SchoolSubmission])
			return httpx.OK(schoolSubmissions{Items: items}), err
		})

	type createInput struct{ Body NewSubmission }
	huma.Register(s.api, s.sch.Op("submitWork", http.MethodPost, "/school/submissions", "Ajukan salinan perangkat milik sendiri ke sekolah", schools.Members),
		func(ctx context.Context, in *createInput) (*httpx.Out[SchoolSubmission], error) {
			// The limit per term can be avoided by naming another term, so the day has one too.
			if err := httpx.Limit(ctx, s.pool, "submission", schools.From(ctx).ID, 60, 24*time.Hour); err != nil {
				return nil, err
			}
			var v SchoolSubmission
			b := in.Body
			err := s.sch.Change(ctx, schools.Members, func(tx pgx.Tx, m schools.Member) error {
				var count int
				// Withdrawn copies count too, because they keep their files.
				if err := tx.QueryRow(ctx, `select count(*) from submissions x join frozen_copies f on f.id = x.id where f.owner_id = $1 and x.academic_year = $2 and x.semester = $3 and x.id <> $4`,
					m.ID, b.AcademicYear, b.Semester, b.ID).Scan(&count); err != nil {
					return err
				}
				if count >= termSubmissions {
					return errSubmissionLimit
				}
				c, files, err := studio.Freeze(ctx, tx, m.Account.ID, b.Kind, b.SourceID, b.MediaID, true)
				if err != nil {
					return err
				}
				fresh, err := keep(ctx, tx, m, b.ID, c.Title, c, files, filesLimit)
				if err != nil {
					return err
				}
				if fresh {
					if _, err := tx.Exec(ctx, `insert into submissions (id, school_id, academic_year, semester, media, blueprint) values ($1, $2, $3, $4, $5, $6)`,
						b.ID, m.SchoolID, b.AcademicYear, b.Semester, len(c.Media), c.BlueprintComplete()); err != nil {
						return err
					}
					if err := schools.Log(ctx, tx, m, "submission.created", &b.ID); err != nil {
						return err
					}
				}
				v, err = oneSubmission(ctx, tx, m, b.ID)
				return err
			})
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.sch.Op("getSubmission", http.MethodGet, "/school/submissions/{id}", "Isi satu pengajuan", schools.Members),
		func(ctx context.Context, in *IDPath) (*httpx.Out[SchoolSubmissionDetail], error) {
			var v SchoolSubmissionDetail
			var err error
			if v.SchoolSubmission, err = oneSubmission(ctx, s.pool, schools.From(ctx), in.ID); err != nil {
				return nil, err
			}
			v.Content, v.Files, err = contentOf(ctx, s.pool, in.ID)
			return httpx.OK(v), err
		})

	asset := s.sch.Op("getSubmissionFile", http.MethodGet, "/school/submissions/{id}/files/{name}", "Gambar atau rekaman dalam pengajuan", schools.Members)
	asset.Responses = binary
	huma.Register(s.api, asset, func(ctx context.Context, in *FilePath) (*huma.StreamResponse, error) {
		if _, err := oneSubmission(ctx, s.pool, schools.From(ctx), in.ID); err != nil {
			return nil, err
		}
		return file(ctx, s.pool, *in)
	})

	withdraw := s.sch.Op("withdrawSubmission", http.MethodDelete, "/school/submissions/{id}", "Tarik pengajuan sendiri. Sekolah tidak dapat membukanya lagi", schools.Members)
	withdraw.DefaultStatus = http.StatusOK
	huma.Register(s.api, withdraw, func(ctx context.Context, in *IDPath) (*httpx.Out[SchoolSubmission], error) {
		var v SchoolSubmission
		err := s.sch.Change(ctx, schools.Members, func(tx pgx.Tx, m schools.Member) (err error) {
			if v, err = oneSubmission(ctx, tx, m, in.ID); err != nil {
				return err
			}
			if v.TeacherID != m.ID {
				return httpx.ErrForbidden
			}
			if v.WithdrawnAt != nil {
				return nil
			}
			if _, err := tx.Exec(ctx, `update submissions set withdrawn_at = now() where id = $1`, in.ID); err != nil {
				return err
			}
			if err := schools.Log(ctx, tx, m, "submission.withdrawn", &in.ID); err != nil {
				return err
			}
			v, err = oneSubmission(ctx, tx, m, in.ID)
			return err
		})
		return httpx.OK(v), err
	})
}

var gradeName = regexp.MustCompile(`^(?:KELAS)?[\s.:_-]*(?:([1-6])(?:\D|$)|(IV|VI|V|I{1,3})(?:$|[^A-Z]|[A-HJ-UWYZ](?:$|[^A-Z])))`)

var romans = map[string]int{"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6}

// gradeOf reads the grade from the name of a class, such as 5A, Kelas 5 or VB. Zero means that it does not say.
func gradeOf(name string) int {
	m := gradeName.FindStringSubmatch(strings.ToUpper(strings.TrimSpace(name)))
	switch {
	case m == nil:
		return 0
	case m[1] != "":
		return int(m[1][0] - '0')
	}
	return romans[m[2]]
}
