package classroom

import (
	"context"
	"errors"
	"math"
	"math/big"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

const assessmentLimit = 60

var (
	errAssessment      = httpx.Fail(http.StatusNotFound, "ASSESSMENT_NOT_FOUND", "Kolom penilaian tidak ditemukan.")
	errAssessmentLimit = httpx.Fail(http.StatusConflict, "ASSESSMENT_LIMIT", "Maksimal 60 kolom penilaian per mapel per semester.")
	errKindExists      = httpx.FailField("kind", "Buku nilai ini sudah punya kolom PTS atau PAS tersebut. Maksimal satu per semester.")
	errObjective       = httpx.FailField("objective", "Isi tujuan pembelajaran untuk sumatif lingkup materi.")
	errAboveMax        = httpx.FailField("maxScore", "Ada nilai di atas skor maksimum baru. Ubah nilainya dulu.")
	errWeights         = httpx.FailField("weights", "Jumlah bobot harus 100.")
	errScore           = httpx.FailField("scores", "Isi nilai dari 0 sampai skor maksimum, paling banyak dua angka desimal, satu kali untuk tiap siswa.")
	errRemedial        = httpx.FailField("scores", "Nilai remedial hanya untuk sumatif, dan butuh nilai awal.")
)

// Gradebook is one subject of one class in one semester, with every number already computed.
type Gradebook struct {
	Classroom   Classroom         `json:"classroom"`
	Subject     Subject           `json:"subject"`
	Semester    int               `json:"semester" enum:"1,2"`
	Settings    Settings          `json:"settings"`
	Version     int               `json:"version" doc:"Versi pengaturan. 0 selama memakai bawaan"`
	Students    []Student         `json:"students"`
	Assessments []Assessment      `json:"assessments"`
	Grades      []StudentGrade    `json:"grades" doc:"Urutan sama dengan students"`
	Stats       Stats             `json:"stats"`
	PerColumn   []AssessmentStats `json:"perColumn"`

	id           string
	cells        map[string]map[string]cell
	descriptions map[string]ScoreDescription
}

const settingsColumns = `g.kktp, g.weight_formative, g.weight_task, g.weight_unit, g.weight_midterm, g.weight_final, g.enrichment_min, g.remedial_capped`

func (b *Gradebook) scanSettings() []any {
	w := &b.Settings.Weights
	return []any{&b.Settings.KKTP, &w.Formative, &w.Task, &w.Unit, &w.Midterm, &w.Final, &b.Settings.EnrichmentMin, &b.Settings.RemedialCapped}
}

// loadBook reads a book. One that was never saved comes back with the default settings.
func loadBook(ctx context.Context, q db.Q, c Classroom, students []Student, subject Subject, semester int) (*Gradebook, error) {
	b := &Gradebook{Classroom: c, Subject: subject, Semester: semester, Students: students, Assessments: []Assessment{},
		cells: map[string]map[string]cell{}, descriptions: map[string]ScoreDescription{}}
	err := q.QueryRow(ctx, `select g.id, g.version, `+settingsColumns+` from gradebooks g where g.classroom_id = $1 and g.subject_id = $2 and g.semester = $3`,
		c.ID, subject.ID, semester).Scan(append([]any{&b.id, &b.Version}, b.scanSettings()...)...)
	if errors.Is(err, pgx.ErrNoRows) {
		enrichment := 90
		b.Settings = Settings{KKTP: 75, Weights: Weights{Task: 30, Unit: 40, Midterm: 15, Final: 15}, EnrichmentMin: &enrichment, RemedialCapped: true}
		b.compute()
		return b, nil
	}
	if err != nil {
		return nil, err
	}
	rows, err := q.Query(ctx, `select a.id, a.kind, a.title, a.objective, a.max_score, to_char(a.day, 'YYYY-MM-DD'), a.version, a.document_id, coalesce(d.kind, '')
		from assessments a left join documents d on d.id = a.document_id where a.gradebook_id = $1 order by a.day, a.id`, b.id)
	if err != nil {
		return nil, err
	}
	if b.Assessments, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Assessment]); err != nil {
		return nil, err
	}
	rows, err = q.Query(ctx, `select s.assessment_id, s.student_id, (s.score * 100)::bigint, (s.remedial * 100)::bigint, s.excused
		from scores s join assessments a on a.id = s.assessment_id where a.gradebook_id = $1`, b.id)
	if err != nil {
		return nil, err
	}
	var assessmentID, studentID string
	var v cell
	if _, err = pgx.ForEachRow(rows, []any{&assessmentID, &studentID, &v.score, &v.remedial, &v.excused}, func() error {
		b.set(assessmentID, studentID, v)
		return nil
	}); err != nil {
		return nil, err
	}
	rows, err = q.Query(ctx, `select student_id, text, version from score_descriptions where gradebook_id = $1`, b.id)
	if err != nil {
		return nil, err
	}
	var d ScoreDescription
	if _, err = pgx.ForEachRow(rows, []any{&studentID, &d.Text, &d.Version}, func() error {
		b.descriptions[studentID] = d
		return nil
	}); err != nil {
		return nil, err
	}
	b.compute()
	return b, nil
}

func (b *Gradebook) set(assessmentID, studentID string, c cell) {
	if b.cells[studentID] == nil {
		b.cells[studentID] = map[string]cell{}
	}
	b.cells[studentID][assessmentID] = c
}

func (b *Gradebook) compute() {
	b.Grades, b.PerColumn = make([]StudentGrade, len(b.Students)), make([]AssessmentStats, len(b.Assessments))
	finals := make([]*big.Rat, len(b.Students))
	for i, st := range b.Students {
		g := b.Settings.grade(st.ID, b.Assessments, b.cells[st.ID])
		if d, ok := b.descriptions[st.ID]; ok {
			g.Description, g.DescriptionVersion = d.Text, d.Version
		}
		b.Grades[i], finals[i] = g, g.exact
	}
	b.Stats = b.Settings.stats(finals)
	for i, a := range b.Assessments {
		values := make([]*big.Rat, len(b.Students))
		for j, st := range b.Students {
			values[j] = b.Settings.effective(b.cells[st.ID][a.ID], a)
		}
		b.PerColumn[i] = AssessmentStats{AssessmentID: a.ID, Stats: b.Settings.stats(values)}
	}
}

func (b *Gradebook) find(assessmentID string) (Assessment, error) {
	for _, a := range b.Assessments {
		if a.ID == assessmentID {
			return a, nil
		}
	}
	return Assessment{}, errAssessment
}

type ScoreEntry struct {
	StudentID string   `json:"studentId" format:"uuid"`
	Score     *float64 `json:"score"`
	Remedial  *float64 `json:"remedial"`
	Excused   bool     `json:"excused"`
}

// column checks the entries of one assessment and returns them as cells. Empty entries are left out.
func (b *Gradebook) column(a Assessment, entries []ScoreEntry) (map[string]cell, error) {
	known, seen, out := map[string]bool{}, map[string]bool{}, map[string]cell{}
	for _, st := range b.Students {
		known[st.ID] = true
	}
	hundredths := func(v *float64) (*int64, bool) {
		if v == nil {
			return nil, true
		}
		n := math.Round(*v * 100)
		x := int64(n)
		return &x, *v >= 0 && *v <= float64(a.MaxScore) && math.Abs(n-*v*100) < 1e-6
	}
	for _, e := range entries {
		if !known[e.StudentID] {
			return nil, errStudent
		}
		score, ok := hundredths(e.Score)
		remedial, fine := hundredths(e.Remedial)
		if seen[e.StudentID] || !ok || !fine || e.Excused && (score != nil || remedial != nil) {
			return nil, errScore
		}
		if remedial != nil && (score == nil || !remediable(a.Kind)) {
			return nil, errRemedial
		}
		seen[e.StudentID] = true
		if e.Excused || score != nil {
			out[e.StudentID] = cell{score: score, remedial: remedial, excused: e.Excused}
		}
	}
	return out, nil
}

// BookPath names a gradebook by what the teacher picked, because it exists before anything is saved.
type BookPath struct {
	ClassroomPath
	SubjectID string `path:"subjectId" format:"uuid"`
	Semester  int    `path:"semester" enum:"1,2"`
}

func openBook(ctx context.Context, q db.Q, me string, p BookPath) (*Gradebook, error) {
	c, err := Own(ctx, q, me, p.ID)
	if err != nil {
		return nil, err
	}
	subject, err := ownSubject(ctx, q, me, p.SubjectID)
	if err != nil {
		return nil, err
	}
	students, err := roster(ctx, q, c.ID)
	if err != nil {
		return nil, err
	}
	return loadBook(ctx, q, c, students, subject, p.Semester)
}

// books loads every saved gradebook of a class in one semester.
func books(ctx context.Context, q db.Q, c Classroom, students []Student, semester int) ([]*Gradebook, error) {
	rows, err := q.Query(ctx, `select s.id, s.name from gradebooks g join subjects s on s.id = g.subject_id
		where g.classroom_id = $1 and g.semester = $2 order by lower(s.name), s.id`, c.ID, semester)
	if err != nil {
		return nil, err
	}
	used, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Subject])
	if err != nil {
		return nil, err
	}
	list := make([]*Gradebook, len(used))
	for i, subject := range used {
		if list[i], err = loadBook(ctx, q, c, students, subject, semester); err != nil {
			return nil, err
		}
	}
	return list, nil
}

// ensureBook creates the book on its first write.
func ensureBook(ctx context.Context, tx pgx.Tx, me string, p BookPath) (*Gradebook, error) {
	b, err := openBook(ctx, tx, me, p)
	if err == nil && b.id == "" {
		err = tx.QueryRow(ctx, `insert into gradebooks (classroom_id, subject_id, semester) values ($1, $2, $3) returning id`, p.ID, p.SubjectID, p.Semester).Scan(&b.id)
	}
	return b, err
}

// AddColumn adds an assessment under the ID that the client chose. The same ID again changes nothing.
func AddColumn(ctx context.Context, tx pgx.Tx, me string, p BookPath, id string, a AssessmentBody) error {
	b, err := ensureBook(ctx, tx, me, p)
	if err != nil {
		return err
	}
	return b.add(ctx, tx, me, id, a)
}

func (b *Gradebook) add(ctx context.Context, tx pgx.Tx, me, id string, a AssessmentBody) error {
	if err := a.clean(); err != nil {
		return err
	}
	if _, err := b.find(id); err == nil {
		return nil
	}
	if len(b.Assessments) >= assessmentLimit {
		return errAssessmentLimit
	}
	if err := ownDocument(ctx, tx, me, a.DocumentID, nil, "exam", "worksheet"); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `insert into assessments (id, gradebook_id, kind, title, objective, max_score, day, document_id) values ($1, $2, $3, $4, $5, $6, $7::date, $8)`,
		id, b.id, a.Kind, a.Title, a.Objective, a.MaxScore, a.Day, a.DocumentID)
	if db.IsUnique(err, "assessments_pkey") {
		return errAssessment
	}
	return err
}

// changeBook returns the book computed again.
func (s *Service) changeBook(ctx context.Context, p BookPath, fn func(tx pgx.Tx, b *Gradebook) error) (*httpx.Out[Gradebook], error) {
	var out *Gradebook
	err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
		b, err := ensureBook(ctx, tx, me.ID, p)
		if err != nil {
			return err
		}
		if err := fn(tx, b); err != nil {
			return err
		}
		out, err = openBook(ctx, tx, me.ID, p)
		return err
	})
	if db.IsUnique(err, "assessments_single_exam") {
		err = errKindExists
	}
	if err != nil {
		return nil, err
	}
	return httpx.OK(*out), nil
}

type gradebookList struct {
	Items []*Gradebook `json:"items"`
}

type AssessmentBody struct {
	Kind      string `json:"kind" enum:"FORMATIF,TUGAS_LKPD,SUMATIF_LM,PTS,PAS"`
	Title     string `json:"title" minLength:"1" maxLength:"120"`
	Objective string `json:"objective" maxLength:"200"`
	MaxScore  int    `json:"maxScore" minimum:"1" maximum:"1000"`
	Day       string `json:"day" format:"date"`
	// DocumentID is the exam or worksheet the scores come from.
	DocumentID *string `json:"documentId" format:"uuid"`
}

func (a *AssessmentBody) clean() (err error) {
	if a.Title, err = line("title", a.Title); err != nil {
		return err
	}
	a.Objective, err = line("objective", a.Objective)
	if err != nil && a.Kind == Unit {
		return errObjective
	}
	return nil
}

// clean checks the weights. At or below the KKTP every passing student would count as enrichment, so the category is turned off.
func (s Settings) clean() (Settings, error) {
	w := s.Weights
	if w.Formative+w.Task+w.Unit+w.Midterm+w.Final != 100 {
		return s, errWeights
	}
	if s.EnrichmentMin != nil && *s.EnrichmentMin <= s.KKTP {
		s.EnrichmentMin = nil
	}
	return s, nil
}

func (s *Service) registerGradebooks() {
	type semesterInput struct {
		ClassroomPath
		Semester int `path:"semester" enum:"1,2"`
	}
	huma.Register(s.api, s.reading("listGradebooks", "/classrooms/{id}/gradebooks/{semester}", "Semua buku nilai satu kelas dalam satu semester"),
		func(ctx context.Context, in *semesterInput) (*httpx.Out[gradebookList], error) {
			v := gradebookList{Items: []*Gradebook{}}
			err := s.snapshot(ctx, func(tx pgx.Tx, me accounts.Account) error {
				c, err := detail(ctx, tx, me.ID, in.ID)
				if err != nil {
					return err
				}
				v.Items, err = books(ctx, tx, c.Classroom, c.Students, in.Semester)
				return err
			})
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.reading("getGradebook", "/classrooms/{id}/gradebooks/{semester}/{subjectId}", "Buku nilai satu mapel"),
		func(ctx context.Context, in *BookPath) (*httpx.Out[Gradebook], error) {
			var b *Gradebook
			err := s.snapshot(ctx, func(tx pgx.Tx, me accounts.Account) (err error) {
				b, err = openBook(ctx, tx, me.ID, *in)
				return err
			})
			if err != nil {
				return nil, err
			}
			return httpx.OK(*b), nil
		})

	type ColumnDraft struct {
		AssessmentID string       `json:"assessmentId" format:"uuid"`
		Scores       []ScoreEntry `json:"scores" maxItems:"60"`
	}
	type previewInput struct {
		BookPath
		Body struct {
			Drafts   []ColumnDraft `json:"drafts" maxItems:"60"`
			Settings *Settings     `json:"settings,omitempty" doc:"Pengaturan yang sedang dicoba. Kosong berarti memakai yang tersimpan"`
		}
	}
	huma.Register(s.api, httpx.Op("previewGrades", http.MethodPost, "/classrooms/{id}/gradebooks/{semester}/{subjectId}/preview", "Hitung nilai yang sedang diketik tanpa menyimpannya", s.acc.Require),
		func(ctx context.Context, in *previewInput) (*httpx.Out[Gradebook], error) {
			b, err := openBook(ctx, s.pool, accounts.From(ctx).ID, in.BookPath)
			if err != nil {
				return nil, err
			}
			for _, draft := range in.Body.Drafts {
				a, err := b.find(draft.AssessmentID)
				if err != nil {
					return nil, err
				}
				cells, err := b.column(a, draft.Scores)
				if err != nil {
					return nil, err
				}
				for _, st := range b.Students {
					b.set(a.ID, st.ID, cells[st.ID])
				}
			}
			if in.Body.Settings != nil {
				if b.Settings, err = in.Body.Settings.clean(); err != nil {
					return nil, err
				}
			}
			b.compute()
			return httpx.OK(*b), nil
		})

	type settingsInput struct {
		BookPath
		Body struct {
			Settings
			Version int `json:"version"`
		}
	}
	huma.Register(s.api, s.writing("updateGradeSettings", http.MethodPut, "/classrooms/{id}/gradebooks/{semester}/{subjectId}/settings", "Ubah KKTP, bobot, pengayaan, dan batas remedial"),
		func(ctx context.Context, in *settingsInput) (*httpx.Out[Gradebook], error) {
			v, err := in.Body.Settings.clean()
			if err != nil {
				return nil, err
			}
			w := v.Weights
			return s.changeBook(ctx, in.BookPath, func(tx pgx.Tx, b *Gradebook) error {
				return updated(ctx, tx, `update gradebooks set version = version + 1, kktp = $3, weight_formative = $4, weight_task = $5, weight_unit = $6,
					weight_midterm = $7, weight_final = $8, enrichment_min = $9, remedial_capped = $10 where id = $1 and version = $2`,
					b.id, in.Body.Version, v.KKTP, w.Formative, w.Task, w.Unit, w.Midterm, w.Final, v.EnrichmentMin, v.RemedialCapped)
			})
		})

	type descriptionInput struct {
		BookPath
		StudentID string `path:"studentId" format:"uuid"`
		Body      struct {
			Version int    `json:"version"`
			Text    string `json:"text" maxLength:"500" doc:"Kosong untuk kembali ke deskripsi otomatis"`
		}
	}
	huma.Register(s.api, s.writing("updateScoreDescription", http.MethodPut, "/classrooms/{id}/gradebooks/{semester}/{subjectId}/descriptions/{studentId}", "Tulis sendiri deskripsi capaian siswa"),
		func(ctx context.Context, in *descriptionInput) (*httpx.Out[Gradebook], error) {
			return s.changeBook(ctx, in.BookPath, func(tx pgx.Tx, b *Gradebook) error {
				if _, err := b.column(Assessment{}, []ScoreEntry{{StudentID: in.StudentID}}); err != nil {
					return err
				}
				if b.descriptions[in.StudentID].Version != in.Body.Version {
					return httpx.ErrVersion
				}
				text, err := line("text", in.Body.Text)
				if err != nil {
					_, err = tx.Exec(ctx, `delete from score_descriptions where gradebook_id = $1 and student_id = $2`, b.id, in.StudentID)
					return err
				}
				_, err = tx.Exec(ctx, `insert into score_descriptions (gradebook_id, student_id, text) values ($1, $2, $3)
					on conflict (gradebook_id, student_id) do update set text = excluded.text, version = score_descriptions.version + 1`, b.id, in.StudentID, text)
				return err
			})
		})

	type assessmentCreateInput struct {
		BookPath
		Body struct {
			AssessmentBody
			ID string `json:"id" format:"uuid" doc:"Dibuat klien, sehingga kiriman ulang tidak menambah kolom kedua"`
		}
	}
	huma.Register(s.api, s.writing("createGradeColumn", http.MethodPost, "/classrooms/{id}/gradebooks/{semester}/{subjectId}/assessments", "Tambah kolom penilaian"),
		func(ctx context.Context, in *assessmentCreateInput) (*httpx.Out[Gradebook], error) {
			return s.changeBook(ctx, in.BookPath, func(tx pgx.Tx, b *Gradebook) error {
				return b.add(ctx, tx, accounts.From(ctx).ID, in.Body.ID, in.Body.AssessmentBody)
			})
		})

	type AssessmentPath struct {
		BookPath
		AssessmentID string `path:"assessmentId" format:"uuid"`
	}
	type assessmentUpdateInput struct {
		AssessmentPath
		Body struct {
			AssessmentBody
			Version int `json:"version"`
		}
	}
	huma.Register(s.api, s.writing("updateGradeColumn", http.MethodPut, "/classrooms/{id}/gradebooks/{semester}/{subjectId}/assessments/{assessmentId}", "Ubah kolom penilaian. Jenisnya tetap"),
		func(ctx context.Context, in *assessmentUpdateInput) (*httpx.Out[Gradebook], error) {
			a := in.Body.AssessmentBody
			if err := a.clean(); err != nil {
				return nil, err
			}
			return s.changeBook(ctx, in.BookPath, func(tx pgx.Tx, b *Gradebook) error {
				old, err := b.find(in.AssessmentID)
				if err != nil {
					return err
				}
				if old.Kind != a.Kind {
					return httpx.FailField("kind", "Jenis penilaian tidak bisa diubah.")
				}
				var above bool
				if err := tx.QueryRow(ctx, `select exists (select 1 from scores where assessment_id = $1 and greatest(score, remedial) > $2)`, old.ID, a.MaxScore).Scan(&above); err != nil {
					return err
				}
				if above {
					return errAboveMax
				}
				if err := ownDocument(ctx, tx, accounts.From(ctx).ID, a.DocumentID, old.DocumentID, "exam", "worksheet"); err != nil {
					return err
				}
				return updated(ctx, tx, `update assessments set version = version + 1, title = $3, objective = $4, max_score = $5, day = $6::date, document_id = $7 where id = $1 and version = $2`,
					old.ID, in.Body.Version, a.Title, a.Objective, a.MaxScore, a.Day, a.DocumentID)
			})
		})

	type assessmentDeleteInput struct {
		AssessmentPath
		Version int `query:"version" required:"true"`
	}
	remove := s.writing("deleteGradeColumn", http.MethodDelete, "/classrooms/{id}/gradebooks/{semester}/{subjectId}/assessments/{assessmentId}", "Hapus kolom beserta nilainya")
	remove.DefaultStatus = http.StatusOK
	huma.Register(s.api, remove,
		func(ctx context.Context, in *assessmentDeleteInput) (*httpx.Out[Gradebook], error) {
			return s.changeBook(ctx, in.BookPath, func(tx pgx.Tx, b *Gradebook) error {
				if _, err := b.find(in.AssessmentID); err != nil {
					return err
				}
				return updated(ctx, tx, `delete from assessments where id = $1 and version = $2`, in.AssessmentID, in.Version)
			})
		})

	type scoresInput struct {
		AssessmentPath
		Body struct {
			Version int          `json:"version"`
			Scores  []ScoreEntry `json:"scores" maxItems:"60" doc:"Seluruh kolom. Siswa yang tidak dikirim menjadi kosong"`
		}
	}
	huma.Register(s.api, s.writing("saveScores", http.MethodPut, "/classrooms/{id}/gradebooks/{semester}/{subjectId}/assessments/{assessmentId}/scores", "Simpan nilai satu kolom"),
		func(ctx context.Context, in *scoresInput) (*httpx.Out[Gradebook], error) {
			return s.changeBook(ctx, in.BookPath, func(tx pgx.Tx, b *Gradebook) error {
				a, err := b.find(in.AssessmentID)
				if err != nil {
					return err
				}
				cells, err := b.column(a, in.Body.Scores)
				if err != nil {
					return err
				}
				if err := updated(ctx, tx, `update assessments set version = version + 1 where id = $1 and version = $2`, a.ID, in.Body.Version); err != nil {
					return err
				}
				if _, err := tx.Exec(ctx, `delete from scores where assessment_id = $1`, a.ID); err != nil {
					return err
				}
				batch := &pgx.Batch{}
				for id, c := range cells {
					batch.Queue(`insert into scores (assessment_id, student_id, score, remedial, excused) values ($1, $2, $3::bigint / 100.0, $4::bigint / 100.0, $5)`, a.ID, id, c.score, c.remedial, c.excused)
				}
				return tx.SendBatch(ctx, batch).Close()
			})
		})

	export := func(ctx context.Context, classroomID, subjectID string, semester int) (*httpx.File, error) {
		if err := httpx.Limit(ctx, s.pool, "grade-export", accounts.From(ctx).ID, 60, time.Hour); err != nil {
			return nil, err
		}
		var render func() (*httpx.File, error)
		err := s.snapshot(ctx, func(tx pgx.Tx, me accounts.Account) error {
			c, err := detail(ctx, tx, me.ID, classroomID)
			if err != nil {
				return err
			}
			var list []*Gradebook
			if subjectID == "" {
				list, err = books(ctx, tx, c.Classroom, c.Students, semester)
			} else {
				var b *Gradebook
				b, err = openBook(ctx, tx, me.ID, BookPath{ClassroomPath{classroomID}, subjectID, semester})
				list = []*Gradebook{b}
			}
			if err != nil {
				return err
			}
			from, to := semesterRange(c.AcademicYear, semester)
			summary, err := attendanceSummary(ctx, tx, c, from, to, defaultThreshold)
			if err != nil {
				return err
			}
			render = func() (*httpx.File, error) { return gradeWorkbook(c, list, semester, subjectID != "", summary) }
			return err
		})
		if err != nil {
			return nil, err
		}
		// Written after the transaction, so that a large class does not hold a database connection meanwhile.
		return render()
	}
	huma.Register(s.api, s.reading("exportClassroom", "/classrooms/{id}/gradebooks/{semester}/export", "Excel semua mapel satu kelas"),
		func(ctx context.Context, in *semesterInput) (*httpx.File, error) {
			return export(ctx, in.ID, "", in.Semester)
		})
	huma.Register(s.api, s.reading("exportGradebook", "/classrooms/{id}/gradebooks/{semester}/{subjectId}/export", "Excel satu mapel"),
		func(ctx context.Context, in *BookPath) (*httpx.File, error) {
			return export(ctx, in.ID, in.SubjectID, in.Semester)
		})
}
