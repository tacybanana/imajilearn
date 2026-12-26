package official

import (
	"context"
	"math"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
)

var (
	errAssessment = httpx.Fail(http.StatusNotFound, "ASSESSMENT_NOT_FOUND", "Penilaian tidak ditemukan.")
	errJournal    = httpx.Fail(http.StatusNotFound, "JOURNAL_NOT_FOUND", "Jurnal tidak ditemukan.")
	errTitle      = httpx.FailField("title", "Judul ini sudah dipakai pada tanggal yang sama.")
)

type OfficialScore struct {
	StudentID string  `json:"studentId" format:"uuid"`
	Value     float64 `json:"value" minimum:"0" maximum:"100"`
}

type OfficialAssessment struct {
	ID         string          `json:"id" format:"uuid"`
	Day        string          `json:"day" format:"date"`
	Title      string          `json:"title"`
	Version    int             `json:"version"`
	RecordedBy string          `json:"recordedBy"`
	UpdatedAt  time.Time       `json:"updatedAt"`
	Scores     []OfficialScore `json:"scores"`
}

type OfficialJournal struct {
	ID         string    `json:"id" format:"uuid"`
	Day        string    `json:"day" format:"date"`
	Title      string    `json:"title"`
	Note       string    `json:"note"`
	Version    int       `json:"version"`
	RecordedBy string    `json:"recordedBy"`
	UpdatedAt  time.Time `json:"updatedAt"`
}

func assessments(ctx context.Context, q db.Q, classID string) ([]OfficialAssessment, error) {
	rows, err := q.Query(ctx, `select x.id, to_char(x.day, 'YYYY-MM-DD'), x.title, x.version, a.name, x.updated_at,
			coalesce((select jsonb_agg(jsonb_build_object('studentId', s.student_id, 'value', s.value)) from official_scores s where s.assessment_id = x.id), '[]')
		from official_assessments x join memberships m on m.id = x.recorded_by join accounts a on a.id = m.account_id
		where x.class_id = $1 order by x.day desc, x.title`, classID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[OfficialAssessment])
}

func journals(ctx context.Context, q db.Q, classID string) ([]OfficialJournal, error) {
	rows, err := q.Query(ctx, `select x.id, to_char(x.day, 'YYYY-MM-DD'), x.title, x.note, x.version, a.name, x.updated_at
		from official_journals x join memberships m on m.id = x.recorded_by join accounts a on a.id = m.account_id
		where x.class_id = $1 order by x.day desc, x.title`, classID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[OfficialJournal])
}

type assessmentList struct {
	Items []OfficialAssessment `json:"items"`
}

type journalList struct {
	Items []OfficialJournal `json:"items"`
}

// saveScores replaces the scores of active students and keeps those of students who have left the class.
func saveScores(ctx context.Context, tx pgx.Tx, classID, assessmentID string, scores []OfficialScore) error {
	ids := make([]string, len(scores))
	values := make([]float64, len(scores))
	seen := map[string]bool{}
	for i, s := range scores {
		if seen[s.StudentID] || math.Abs(math.Round(s.Value*100)-s.Value*100) > 1e-6 {
			return httpx.FailField("scores", "Isi satu nilai 0 sampai 100 untuk tiap siswa, paling banyak dua angka desimal.")
		}
		seen[s.StudentID] = true
		ids[i], values[i] = s.StudentID, s.Value
	}
	var active int
	if err := tx.QueryRow(ctx, `select count(*) from official_students where class_id = $1 and active and id = any($2::uuid[])`, classID, ids).Scan(&active); err != nil {
		return err
	}
	if active != len(ids) {
		return httpx.FailField("scores", "Ada siswa yang tidak aktif atau berasal dari kelas lain.")
	}
	if _, err := tx.Exec(ctx, `delete from official_scores s using official_students st where s.assessment_id = $1 and st.id = s.student_id and st.active`, assessmentID); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `insert into official_scores (assessment_id, student_id, value) select $1, * from unnest($2::uuid[], $3::float8[])`, assessmentID, ids, values)
	return err
}

func recordUnique(err error) error {
	if db.IsUnique(err, "official_assessments_title") || db.IsUnique(err, "official_journals_title") {
		return errTitle
	}
	return err
}

func (s *Service) registerRecords() {
	huma.Register(s.api, s.sch.Op("listAssessments", http.MethodGet, "/school/classes/{id}/assessments", "Nilai kelas resmi", schools.Members),
		func(ctx context.Context, in *ClassPath) (*httpx.Out[assessmentList], error) {
			if _, err := fullClass(ctx, s.pool, schools.From(ctx), in.ID); err != nil {
				return nil, err
			}
			items, err := assessments(ctx, s.pool, in.ID)
			if err != nil {
				return nil, err
			}
			return httpx.OK(assessmentList{Items: items}), nil
		})

	type AssessmentBody struct {
		Day    string          `json:"day" format:"date"`
		Title  string          `json:"title" minLength:"1" maxLength:"100"`
		Scores []OfficialScore `json:"scores" minItems:"1" maxItems:"999"`
	}
	// write covers create and update. An empty ID creates.
	saveAssessment := func(ctx context.Context, classID, id string, version int, b AssessmentBody) (out *httpx.Out[assessmentList], err error) {
		title, err := clean("title", b.Title)
		if err != nil {
			return nil, err
		}
		err = s.sch.Change(ctx, teachers, func(tx pgx.Tx, m schools.Member) error {
			c, err := fullClass(ctx, tx, m, classID)
			if err != nil {
				return err
			}
			if err := checkDay(ctx, tx, c, b.Day); err != nil {
				return err
			}
			if id == "" {
				if err := roomFor(ctx, tx, `official_assessments`, c.ID); err != nil {
					return err
				}
				err = tx.QueryRow(ctx, `insert into official_assessments (class_id, day, title, recorded_by) values ($1, $2::date, $3, $4) returning id`, c.ID, b.Day, title, m.ID).Scan(&id)
			} else {
				err = updateVersioned(ctx, tx, errAssessment, `official_assessments`, `day = $4::date, title = $5, recorded_by = $6`, id, c.ID, version, b.Day, title, m.ID)
			}
			if err != nil {
				return err
			}
			if err := saveScores(ctx, tx, c.ID, id, b.Scores); err != nil {
				return err
			}
			if err := schools.Log(ctx, tx, m, "assessment.saved", &id); err != nil {
				return err
			}
			items, err := assessments(ctx, tx, c.ID)
			out = httpx.OK(assessmentList{Items: items})
			return err
		})
		return out, recordUnique(err)
	}

	type assessmentCreateInput struct {
		ClassPath
		Body AssessmentBody
	}
	huma.Register(s.api, s.sch.Op("createAssessment", http.MethodPost, "/school/classes/{id}/assessments", "Catat penilaian kelas resmi", teachers),
		func(ctx context.Context, in *assessmentCreateInput) (*httpx.Out[assessmentList], error) {
			return saveAssessment(ctx, in.ID, "", 0, in.Body)
		})

	type assessmentUpdateInput struct {
		ClassPath
		AssessmentID string `path:"assessmentId" format:"uuid"`
		Body         struct {
			AssessmentBody
			Version int `json:"version"`
		}
	}
	huma.Register(s.api, s.sch.Op("updateAssessment", http.MethodPut, "/school/classes/{id}/assessments/{assessmentId}", "Ubah penilaian kelas resmi", teachers),
		func(ctx context.Context, in *assessmentUpdateInput) (*httpx.Out[assessmentList], error) {
			return saveAssessment(ctx, in.ID, in.AssessmentID, in.Body.Version, in.Body.AssessmentBody)
		})

	huma.Register(s.api, s.sch.Op("listJournals", http.MethodGet, "/school/classes/{id}/journals", "Jurnal kelas resmi", schools.Members),
		func(ctx context.Context, in *ClassPath) (*httpx.Out[journalList], error) {
			if _, err := fullClass(ctx, s.pool, schools.From(ctx), in.ID); err != nil {
				return nil, err
			}
			items, err := journals(ctx, s.pool, in.ID)
			if err != nil {
				return nil, err
			}
			return httpx.OK(journalList{Items: items}), nil
		})

	type JournalBody struct {
		Day   string `json:"day" format:"date"`
		Title string `json:"title" minLength:"1" maxLength:"100"`
		Note  string `json:"note" minLength:"1" maxLength:"1000"`
	}
	saveJournal := func(ctx context.Context, classID, id string, version int, b JournalBody) (out *httpx.Out[journalList], err error) {
		title, err := clean("title", b.Title)
		if err != nil {
			return nil, err
		}
		err = s.sch.Change(ctx, teachers, func(tx pgx.Tx, m schools.Member) error {
			c, err := fullClass(ctx, tx, m, classID)
			if err != nil {
				return err
			}
			if err := checkDay(ctx, tx, c, b.Day); err != nil {
				return err
			}
			if id == "" {
				if err := roomFor(ctx, tx, `official_journals`, c.ID); err != nil {
					return err
				}
				err = tx.QueryRow(ctx, `insert into official_journals (class_id, day, title, note, recorded_by) values ($1, $2::date, $3, $4, $5) returning id`, c.ID, b.Day, title, b.Note, m.ID).Scan(&id)
			} else {
				err = updateVersioned(ctx, tx, errJournal, `official_journals`, `day = $4::date, title = $5, note = $6, recorded_by = $7`, id, c.ID, version, b.Day, title, b.Note, m.ID)
			}
			if err != nil {
				return err
			}
			if err := schools.Log(ctx, tx, m, "journal.saved", &id); err != nil {
				return err
			}
			items, err := journals(ctx, tx, c.ID)
			out = httpx.OK(journalList{Items: items})
			return err
		})
		return out, recordUnique(err)
	}

	type journalCreateInput struct {
		ClassPath
		Body JournalBody
	}
	huma.Register(s.api, s.sch.Op("createJournal", http.MethodPost, "/school/classes/{id}/journals", "Tulis jurnal kelas resmi", teachers),
		func(ctx context.Context, in *journalCreateInput) (*httpx.Out[journalList], error) {
			return saveJournal(ctx, in.ID, "", 0, in.Body)
		})

	type journalUpdateInput struct {
		ClassPath
		JournalID string `path:"journalId" format:"uuid"`
		Body      struct {
			JournalBody
			Version int `json:"version"`
		}
	}
	huma.Register(s.api, s.sch.Op("updateJournal", http.MethodPut, "/school/classes/{id}/journals/{journalId}", "Ubah jurnal kelas resmi", teachers),
		func(ctx context.Context, in *journalUpdateInput) (*httpx.Out[journalList], error) {
			return saveJournal(ctx, in.ID, in.JournalID, in.Body.Version, in.Body.JournalBody)
		})
}

// updateVersioned changes one record of a class. Table and assignments are constants from this file, never input.
func updateVersioned(ctx context.Context, tx pgx.Tx, missing error, table, assignments, id, classID string, version int, args ...any) error {
	var current int
	err := tx.QueryRow(ctx, `select version from `+table+` where id = $1 and class_id = $2`, id, classID).Scan(&current)
	if err == pgx.ErrNoRows {
		return missing
	}
	if err != nil {
		return err
	}
	if current != version {
		return httpx.ErrVersion
	}
	_, err = tx.Exec(ctx, `update `+table+` set `+assignments+`, version = version + 1, updated_at = now() where id = $1 and class_id = $2 and version = $3`,
		append([]any{id, classID, version}, args...)...)
	return err
}

// classRecords is far more than a school year needs. Every list of a class loads all of its records.
const classRecords = 500

func roomFor(ctx context.Context, tx pgx.Tx, table, classID string) error {
	var n int
	if err := tx.QueryRow(ctx, `select count(*) from `+table+` where class_id = $1`, classID).Scan(&n); err != nil {
		return err
	}
	if n >= classRecords {
		return httpx.Fail(http.StatusConflict, "RECORD_LIMIT", "Satu kelas memuat paling banyak 500 catatan. Hapus yang tidak dipakai.")
	}
	return nil
}
