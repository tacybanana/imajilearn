package portal

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/classroom"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/studio"
)

const (
	sourceExam      = "EXAM"
	sourceWorksheet = "LKPD"
	modeRead        = "BACA"
	modePractice    = "LATIHAN"
	modeGraded      = "NILAI"

	autoGraded  = "AUTO_GRADED"
	needsReview = "NEEDS_REVIEW"
	reviewed    = "REVIEWED"
	approved    = "APPROVED"
	regrade     = "REGRADE_PENDING"

	assignmentLimit = 120
)

var (
	errAssignment      = httpx.Fail(http.StatusNotFound, "ASSIGNMENT_NOT_FOUND", "Tugas tidak ditemukan.")
	errAssignmentLimit = httpx.Fail(http.StatusConflict, "ASSIGNMENT_LIMIT", "Maksimal 120 tugas aktif per kelas. Arsipkan tugas lama.")
	errAnswersOut      = httpx.Fail(http.StatusConflict, "ANSWERS_SHOWN", "Kunci jawaban sudah tampil untuk siswa, jadi tugas ini tidak bisa dibuka lagi. Bagikan tugas baru.")
	errArchived        = httpx.Fail(http.StatusConflict, "ASSIGNMENT_ARCHIVED", "Tugas yang diarsipkan tidak bisa dibuka lagi.")
	errAnswered        = httpx.Fail(http.StatusConflict, "ASSIGNMENT_HAS_SUBMISSIONS", "Tugas sudah punya jawaban siswa. Arsipkan saja.")
	errSource          = httpx.Fail(http.StatusNotFound, "SOURCE_NOT_FOUND", "Isi yang ingin dibagikan tidak ditemukan.")
	errNotReady        = httpx.Fail(http.StatusConflict, "SOURCE_NOT_READY", "Lengkapi atau buat isinya terlebih dahulu.")
	errMediaMissing    = httpx.Fail(http.StatusConflict, "MEDIA_NOT_READY", "Media yang dipilih belum dibuat untuk materi ini.")
	errPast            = httpx.FailField("dueAt", "Tenggat harus setelah sekarang.")
	errColumn          = httpx.FailField("column", "Pilih kolom Buku Nilai untuk tugas bernilai.")
)

type Assignment struct {
	ID           string     `json:"id" format:"uuid"`
	Source       string     `json:"source" enum:"EXAM,LKPD,MATERIAL"`
	Mode         string     `json:"mode" enum:"BACA,LATIHAN,NILAI"`
	Status       string     `json:"status" enum:"PUBLISHED,CLOSED,ARCHIVED"`
	Title        string     `json:"title"`
	Instructions string     `json:"instructions"`
	DueAt        *time.Time `json:"dueAt"`
	Submissions  int        `json:"submissions" doc:"Semua jawaban yang masuk"`
}

type ColumnInfo struct {
	Title    string `json:"title"`
	MaxScore int    `json:"maxScore"`
}

type Submission struct {
	ID            string      `json:"id" format:"uuid"`
	StudentID     string      `json:"studentId" format:"uuid"`
	Attempt       int         `json:"attempt"`
	Status        string      `json:"status" enum:"COMPLETED,AUTO_GRADED,NEEDS_REVIEW,REVIEWED,APPROVED,REGRADE_PENDING"`
	Late          bool        `json:"late"`
	SubmittedAt   time.Time   `json:"submittedAt"`
	Answers       Answers     `json:"answers"`
	Marks         AnswerMarks `json:"marks"`
	Score         *float64    `json:"score"`
	MaxScore      *float64    `json:"maxScore"`
	FinalScore    *float64    `json:"finalScore" doc:"Nilai yang disetujui, dalam skala kolom"`
	Sync          string      `json:"sync" enum:"NONE,SYNCED,CONFLICT,KEPT,LINK_MISSING"`
	ConflictScore *float64    `json:"conflictScore" doc:"Nilai di buku saat berbeda, null bila siswa dikecualikan"`
	Version       int         `json:"version"`
}

const submissionSQL = `select id, student_id, attempt, status, late, submitted_at, answers, marks, score, max_score, final_score, sync, conflict_score, version from class_submissions `

func ready(status string) bool {
	return status == autoGraded || status == reviewed || status == regrade
}

type AssignmentRow struct {
	StudentID  string      `json:"studentId" format:"uuid"`
	RollNumber int         `json:"rollNumber"`
	Name       string      `json:"name"`
	Submission *Submission `json:"submission" doc:"Percobaan terakhir"`
}

type AssignmentCounts struct {
	Submitted   int `json:"submitted"`
	NeedsReview int `json:"needsReview"`
	Ready       int `json:"ready" doc:"Siap disetujui"`
	Approved    int `json:"approved"`
}

type AssignmentDetail struct {
	Assignment
	Column    *ColumnInfo           `json:"column" doc:"Null pada mode NILAI berarti kolomnya sudah dihapus"`
	Questions []studio.ExamQuestion `json:"questions" doc:"Naskah lengkap beserta kunci, hanya untuk guru"`
	Rows      []AssignmentRow       `json:"rows" doc:"Siswa aktif, urut nomor absen"`
	Counts    AssignmentCounts      `json:"counts"`
	Analysis  *Analysis             `json:"analysis" doc:"Hanya untuk ujian"`
}

const assignmentSQL = `select id, source, mode, status, title, instructions, due_at, (select count(*) from class_submissions where assignment_id = t.id) from class_assignments t where classroom_id = $1 `

func assignments(ctx context.Context, q db.Q, classroomID string) ([]Assignment, error) {
	rows, err := q.Query(ctx, assignmentSQL+`order by created_at desc, id`, classroomID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Assignment])
}

// ownAssignment proves that both the class and the assignment belong to the teacher.
func ownAssignment(ctx context.Context, q db.Q, me, classroomID, id string) (v Assignment, err error) {
	if _, err = classroom.Own(ctx, q, me, classroomID); err != nil {
		return v, err
	}
	rows, err := q.Query(ctx, assignmentSQL+`and id = $2`, classroomID, id)
	if err != nil {
		return v, err
	}
	v, err = pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Assignment])
	if errors.Is(err, pgx.ErrNoRows) {
		err = errAssignment
	}
	return v, err
}

func detail(ctx context.Context, q db.Q, me, classroomID, id string) (v AssignmentDetail, err error) {
	if v.Assignment, err = ownAssignment(ctx, q, me, classroomID, id); err != nil {
		return v, err
	}
	v.Questions = []studio.ExamQuestion{}
	if v.Source == sourceExam {
		s, err := sharedOf(ctx, q, id)
		if err != nil {
			return v, err
		}
		if v.Questions, err = s.questions(); err != nil {
			return v, err
		}
	}
	if err = q.QueryRow(ctx, `select case when a.id is not null then jsonb_build_object('title', a.title, 'maxScore', a.max_score) end
		from class_assignments t left join assessments a on a.id = t.assessment_id where t.id = $1`, id).Scan(&v.Column); err != nil {
		return v, err
	}
	rows, err := q.Query(ctx, submissionSQL+`where id in (select distinct on (student_id) id from class_submissions where assignment_id = $1 order by student_id, attempt desc)`, id)
	if err != nil {
		return v, err
	}
	latest, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Submission])
	if err != nil {
		return v, err
	}
	rows, err = q.Query(ctx, `select s.id, s.roll_number, s.name, null from students s join classrooms c on c.id = s.classroom_id join accounts a on a.id = c.account_id
		where c.id = $1 and coalesce(s.left_on > `+here+`, true) order by s.roll_number`, classroomID)
	if err != nil {
		return v, err
	}
	if v.Rows, err = pgx.CollectRows(rows, pgx.RowToStructByPos[AssignmentRow]); err != nil {
		return v, err
	}
	for i := range v.Rows {
		n := slices.IndexFunc(latest, func(s Submission) bool { return s.StudentID == v.Rows[i].StudentID })
		if n < 0 {
			continue
		}
		s := &latest[n]
		v.Rows[i].Submission = s
		v.Counts.Submitted++
		switch {
		case ready(s.Status):
			v.Counts.Ready++
		case s.Status == needsReview:
			v.Counts.NeedsReview++
		case s.Status == approved:
			v.Counts.Approved++
		}
	}
	if v.Source == sourceExam {
		a := analyze(v.Questions, latest)
		v.Analysis = &a
	}
	return v, nil
}

type NewColumn struct {
	Title     string `json:"title" maxLength:"120" doc:"Kosong memakai judul tugas"`
	Objective string `json:"objective" maxLength:"200"`
	MaxScore  int    `json:"maxScore" minimum:"1" maximum:"1000"`
}

// ColumnTarget says where approved scores go. PTS and PAS are missing, because nobody watches a student at home.
type ColumnTarget struct {
	SubjectID    string     `json:"subjectId" format:"uuid"`
	Semester     int        `json:"semester" enum:"1,2"`
	Kind         string     `json:"kind" enum:"FORMATIF,TUGAS_LKPD,SUMATIF_LM"`
	AssessmentID string     `json:"assessmentId,omitempty" format:"uuid" doc:"Kolom yang sudah ada"`
	New          *NewColumn `json:"new,omitempty" doc:"Kolom baru, bila assessmentId kosong"`
}

type AssignmentInput struct {
	ID           string        `json:"id" format:"uuid" doc:"Dibuat klien, sehingga kiriman ulang tidak membagikan dua kali"`
	Source       string        `json:"source" enum:"EXAM,LKPD,MATERIAL"`
	SourceID     string        `json:"sourceId" format:"uuid"`
	Mode         string        `json:"mode" enum:"BACA,LATIHAN,NILAI"`
	MediaKinds   []string      `json:"mediaKinds" maxItems:"4" enum:"reading,slides,song,visual" doc:"Hanya untuk materi"`
	MediaID      string        `json:"mediaId,omitempty" format:"uuid" doc:"Media yang dipilih untuk jenisnya. Selain itu dipakai yang terbaru"`
	Title        string        `json:"title" minLength:"1" maxLength:"120"`
	Instructions string        `json:"instructions" maxLength:"500"`
	DueAt        *time.Time    `json:"dueAt"`
	Place        string        `json:"place" enum:"KELAS,RUMAH"`
	AllowLate    bool          `json:"allowLate"`
	Reveal       string        `json:"reveal" enum:"SETELAH_KIRIM,SETELAH_TENGGAT,SETELAH_APPROVE,TIDAK" doc:"Kapan kunci dan pembahasan tampil"`
	MaxAttempts  int           `json:"maxAttempts" minimum:"1" maximum:"10" doc:"Selain latihan selalu satu kali"`
	Column       *ColumnTarget `json:"column,omitempty" doc:"Wajib untuk mode NILAI"`
}

// share freezes the content, because students must answer the paper that the teacher shared and not a later edit.
func (in AssignmentInput) share(ctx context.Context, tx pgx.Tx, me string) (content any, media []string, err error) {
	media = []string{}
	if in.Source == "MATERIAL" {
		if len(in.MediaKinds) == 0 {
			return nil, nil, httpx.FailField("mediaKinds", "Pilih paling sedikit satu media.")
		}
		for _, kind := range in.MediaKinds {
			var id string
			err := tx.QueryRow(ctx, `select id from media where account_id = $1 and material_id = $2 and kind = $3 and generated_at is not null order by id::text = $4 desc, generated_at desc limit 1`, me, in.SourceID, kind, in.MediaID).Scan(&id)
			if errors.Is(err, pgx.ErrNoRows) {
				err = errMediaMissing
			}
			if err != nil {
				return nil, nil, err
			}
			media = append(media, id)
		}
		return nil, media, nil
	}
	kind := map[string]string{sourceExam: "exam", sourceWorksheet: "worksheet"}[in.Source]
	var body json.RawMessage
	var written bool
	err = tx.QueryRow(ctx, `select body, generated_at is not null and status = 'ready' from documents where id = $1 and account_id = $2 and kind = $3`, in.SourceID, me, kind).Scan(&body, &written)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil, errSource
	}
	if err != nil {
		return nil, nil, err
	}
	if in.Source == sourceWorksheet {
		if !written {
			return nil, nil, errNotReady
		}
		return body, media, nil
	}
	var exam studio.Exam
	if err := json.Unmarshal(body, &exam); err != nil {
		return nil, nil, err
	}
	most := 0.0
	for _, q := range exam.Questions {
		n := correctOption(q)
		if strings.TrimSpace(q.Prompt) == "" || q.Form == multipleChoice && (n < 0 || n >= len(q.Options)) {
			return nil, nil, errNotReady
		}
		most += q.Score
	}
	if most == 0 {
		return nil, nil, errNotReady
	}
	return exam.Questions, media, nil
}

// column returns the gradebook column for approved scores, and adds it when the teacher asked for a new one.
func (in AssignmentInput) column(ctx context.Context, tx pgx.Tx, me accounts.Account, classroomID string) (*string, error) {
	c := in.Column
	if in.Mode != modeGraded {
		return nil, nil
	}
	if c == nil || (c.AssessmentID == "") == (c.New == nil) {
		return nil, errColumn
	}
	if c.New == nil {
		var ok bool
		err := tx.QueryRow(ctx, `select exists (select 1 from assessments a join gradebooks g on g.id = a.gradebook_id where a.id = $1 and g.classroom_id = $2 and g.subject_id = $3 and g.semester = $4 and a.kind = $5)`,
			c.AssessmentID, classroomID, c.SubjectID, c.Semester, c.Kind).Scan(&ok)
		if err == nil && !ok {
			err = errColumn
		}
		return &c.AssessmentID, err
	}
	id, title, day := uuid.NewString(), c.New.Title, classroom.Today(me)
	if strings.TrimSpace(title) == "" {
		title = in.Title
	}
	if in.DueAt != nil {
		day = classroom.DayAt(me, *in.DueAt)
	}
	return &id, classroom.AddColumn(ctx, tx, me.ID, classroom.BookPath{ClassroomPath: classroom.ClassroomPath{ID: classroomID}, SubjectID: c.SubjectID, Semester: c.Semester}, id,
		classroom.AssessmentBody{Kind: c.Kind, Title: title, Objective: c.New.Objective, MaxScore: c.New.MaxScore, Day: day, DocumentID: &in.SourceID})
}

func (in AssignmentInput) create(ctx context.Context, tx pgx.Tx, me accounts.Account, classroomID string) error {
	var opened, repeated bool
	var count int
	if err := tx.QueryRow(ctx, `select exists (select 1 from portals where classroom_id = $1), exists (select 1 from class_assignments where id = $2 and classroom_id = $1),
			(select count(*) from class_assignments where classroom_id = $1 and status <> 'ARCHIVED')`, classroomID, in.ID).Scan(&opened, &repeated, &count); err != nil || repeated {
		return err
	}
	in.Title, in.Instructions = strings.Join(strings.Fields(in.Title), " "), strings.TrimSpace(in.Instructions)
	switch {
	case !opened:
		return errClosed
	case count >= assignmentLimit:
		return errAssignmentLimit
	case in.Title == "":
		return httpx.FailField("title", "Wajib diisi")
	case (in.Source == sourceExam) == (in.Mode == modeRead):
		return httpx.FailField("mode", "Ujian dipakai untuk latihan atau nilai, selain itu untuk dibaca.")
	case in.DueAt != nil && !in.DueAt.After(time.Now()):
		return errPast
	}
	if in.Mode != modePractice {
		in.MaxAttempts = 1
	}
	if in.Source != sourceExam {
		in.Reveal = "TIDAK"
	}
	content, media, err := in.share(ctx, tx, me.ID)
	if err != nil {
		return err
	}
	column, err := in.column(ctx, tx, me, classroomID)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `insert into class_assignments (id, classroom_id, source, source_id, mode, title, instructions, place, allow_late, reveal, max_attempts, due_at, content, media_ids, assessment_id)
		values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
		in.ID, classroomID, in.Source, in.SourceID, in.Mode, in.Title, in.Instructions, in.Place, in.AllowLate, in.Reveal, in.MaxAttempts, in.DueAt, content, media, column)
	if db.IsUnique(err, "class_assignments_pkey") {
		err = errAssignment
	}
	return err
}

type AssignmentPath struct {
	RoomPath
	AssignmentID string `path:"assignmentId" format:"uuid"`
}

// changeAssignment holds the assignment against submissions that arrive meanwhile, and returns its new state.
func (s *Service) changeAssignment(ctx context.Context, p AssignmentPath, fn func(tx pgx.Tx, a Assignment) error) (*httpx.Out[AssignmentDetail], error) {
	var v AssignmentDetail
	err := accounts.Change(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) error {
		if _, err := tx.Exec(ctx, `select 1 from class_assignments where id = $1 and classroom_id = $2 for update`, p.AssignmentID, p.ID); err != nil {
			return err
		}
		a, err := ownAssignment(ctx, tx, me.ID, p.ID, p.AssignmentID)
		if err != nil {
			return err
		}
		if err := fn(tx, a); err != nil {
			return err
		}
		v, err = detail(ctx, tx, me.ID, p.ID, p.AssignmentID)
		return err
	})
	return httpx.OK(v), err
}

func (s *Service) registerAssignments() {
	type createInput struct {
		RoomPath
		Body AssignmentInput
	}
	huma.Register(s.api, s.writing("shareAssignment", http.MethodPost, "/classrooms/{id}/assignments", "Bagikan soal, LKPD, atau materi ke kelas"),
		func(ctx context.Context, in *createInput) (*httpx.Out[AssignmentDetail], error) {
			var v AssignmentDetail
			err := accounts.Change(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) error {
				if _, err := classroom.Own(ctx, tx, me.ID, in.ID); err != nil {
					return err
				}
				if err := in.Body.create(ctx, tx, me, in.ID); err != nil {
					return err
				}
				var err error
				v, err = detail(ctx, tx, me.ID, in.ID, in.Body.ID)
				return err
			})
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.reading("getAssignment", "/classrooms/{id}/assignments/{assignmentId}", "Kemajuan siswa, jawaban, dan analisis soal"),
		func(ctx context.Context, in *AssignmentPath) (*httpx.Out[AssignmentDetail], error) {
			var v AssignmentDetail
			err := accounts.Snapshot(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) (err error) {
				v, err = detail(ctx, tx, me.ID, in.ID, in.AssignmentID)
				return err
			})
			return httpx.OK(v), err
		})

	type statusInput struct {
		AssignmentPath
		Body struct {
			Status string `json:"status" enum:"PUBLISHED,CLOSED,ARCHIVED"`
		}
	}
	huma.Register(s.api, s.writing("setAssignmentStatus", http.MethodPut, "/classrooms/{id}/assignments/{assignmentId}/status", "Tutup, buka lagi, atau arsipkan tugas"),
		func(ctx context.Context, in *statusInput) (*httpx.Out[AssignmentDetail], error) {
			return s.changeAssignment(ctx, in.AssignmentPath, func(tx pgx.Tx, a Assignment) error {
				if a.Status == "ARCHIVED" && in.Body.Status != a.Status {
					return errArchived
				}
				if a.Status == "CLOSED" && in.Body.Status == "PUBLISHED" {
					// Closing was what let the answers out. Opening again would hand them to whoever has not finished.
					var out bool
					if err := tx.QueryRow(ctx, `select t.source = 'EXAM' and t.reveal = 'SETELAH_TENGGAT' and (t.allow_late or t.due_at is null) and coalesce(t.due_at < now(), true)
							and exists (select 1 from class_submissions where assignment_id = t.id) from class_assignments t where t.id = $1`, a.ID).Scan(&out); err != nil {
						return err
					}
					if out {
						return errAnswersOut
					}
				}
				_, err := tx.Exec(ctx, `update class_assignments set status = $2 where id = $1`, a.ID, in.Body.Status)
				return err
			})
		})

	huma.Register(s.api, s.writing("deleteAssignment", http.MethodDelete, "/classrooms/{id}/assignments/{assignmentId}", "Hapus tugas yang belum dijawab siapa pun"),
		func(ctx context.Context, in *AssignmentPath) (*struct{}, error) {
			return nil, accounts.Change(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) error {
				if _, err := tx.Exec(ctx, `select 1 from class_assignments where id = $1 and classroom_id = $2 for update`, in.AssignmentID, in.ID); err != nil {
					return err
				}
				a, err := ownAssignment(ctx, tx, me.ID, in.ID, in.AssignmentID)
				if err != nil {
					return err
				}
				if a.Submissions > 0 {
					return errAnswered
				}
				_, err = tx.Exec(ctx, `delete from class_assignments where id = $1`, a.ID)
				return err
			})
		})
}
