package portal

import (
	"context"
	"encoding/json"
	"errors"
	"maps"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/studio"
)

var (
	errDue       = httpx.Fail(http.StatusConflict, "ASSIGNMENT_CLOSED", "Tenggat tugas sudah lewat.")
	errAttempts  = httpx.Fail(http.StatusConflict, "ATTEMPTS_EXHAUSTED", "Kesempatan mengerjakan sudah habis.")
	errAttemptNo = httpx.Fail(http.StatusConflict, "ATTEMPT_CHANGED", "Percobaan sudah berubah. Muat ulang tugas.")
)

type StudentTask struct {
	ID           string     `json:"id" format:"uuid"`
	Source       string     `json:"source" enum:"EXAM,LKPD,MATERIAL"`
	Mode         string     `json:"mode" enum:"BACA,LATIHAN,NILAI"`
	Title        string     `json:"title"`
	Instructions string     `json:"instructions"`
	Place        string     `json:"place" enum:"KELAS,RUMAH"`
	DueAt        *time.Time `json:"dueAt"`
	Closed       bool       `json:"closed" doc:"Guru menutup tugas, atau tenggat lewat dan yang terlambat tidak diterima"`
	MaxAttempts  int        `json:"maxAttempts"`
	Attempts     int        `json:"attempts" doc:"Yang sudah dikirim"`
	Status       string     `json:"status" enum:",COMPLETED,AUTO_GRADED,NEEDS_REVIEW,REVIEWED,APPROVED,REGRADE_PENDING" doc:"Pengiriman terakhir, kosong bila belum ada"`
}

func (t StudentTask) open() bool { return !t.Closed && t.Attempts < t.MaxAttempts }

// AttemptResult never tells a student about the gradebook, the rubric or anyone else.
type AttemptResult struct {
	Attempt     int          `json:"attempt"`
	Status      string       `json:"status" enum:"COMPLETED,AUTO_GRADED,NEEDS_REVIEW,REVIEWED,APPROVED,REGRADE_PENDING"`
	Late        bool         `json:"late"`
	SubmittedAt time.Time    `json:"submittedAt"`
	Score       *float64     `json:"score" doc:"Null selama guru belum menampilkannya"`
	MaxScore    *float64     `json:"maxScore"`
	FinalScore  *float64     `json:"finalScore" doc:"Nilai yang disetujui guru"`
	Review      []ReviewItem `json:"review" doc:"Pembahasan, kosong selama belum boleh tampil"`
}

type StudentMedia struct {
	ID    string `json:"id" format:"uuid"`
	Kind  string `json:"kind" enum:"reading,slides,visual,song"`
	Title string `json:"title"`
	studio.MediaContent
}

type StudentTaskDetail struct {
	StudentTask
	Questions []StudentQuestion `json:"questions" doc:"Kosong bila tidak bisa dikerjakan lagi"`
	Worksheet *StudentWorksheet `json:"worksheet"`
	Media     []StudentMedia    `json:"media" doc:"Media yang sudah dihapus guru tidak ikut"`
	Results   []AttemptResult   `json:"results" doc:"Urut percobaan"`
}

// taskSQL also keeps a closed task for students who handed it in, when the teacher promised them the answers after closing.
const taskSQL = `select t.id, t.source, t.mode, t.title, t.instructions, t.place, t.due_at, t.status = 'CLOSED' or coalesce(t.due_at < now(), false) and not t.allow_late, t.max_attempts,
		coalesce(x.attempt, 0), coalesce(x.status, '')
	from class_assignments t left join lateral (select attempt, status from class_submissions where assignment_id = t.id and student_id = $2 order by attempt desc limit 1) x on true
	where t.classroom_id = $1 and (t.status = 'PUBLISHED' or t.status = 'CLOSED' and t.reveal = 'SETELAH_TENGGAT' and x.attempt is not null) `

func (p pupil) task(ctx context.Context, q db.Q, id, lock string) (StudentTask, error) {
	rows, err := q.Query(ctx, taskSQL+`and t.id = $3 `+lock, p.classroomID, p.id, id)
	if err != nil {
		return StudentTask{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[StudentTask])
	if errors.Is(err, pgx.ErrNoRows) {
		err = errAssignment
	}
	return v, err
}

// shared holds what an assignment keeps to itself.
type shared struct {
	reveal    string
	allowLate bool
	content   json.RawMessage
	mediaIDs  []string
}

func (s shared) questions() (v []studio.ExamQuestion, err error) {
	err = json.Unmarshal(s.content, &v)
	return v, err
}

func sharedOf(ctx context.Context, q db.Q, id string) (v shared, err error) {
	err = q.QueryRow(ctx, `select reveal, allow_late, content, media_ids::text[] from class_assignments where id = $1`, id).Scan(&v.reveal, &v.allowLate, &v.content, &v.mediaIDs)
	return v, err
}

func (p pupil) results(ctx context.Context, q db.Q, t StudentTask, s shared, questions []studio.ExamQuestion) ([]AttemptResult, error) {
	rows, err := q.Query(ctx, submissionSQL+`where assignment_id = $1 and student_id = $2 order by attempt`, t.ID, p.id)
	if err != nil {
		return nil, err
	}
	submissions, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Submission])
	if err != nil {
		return nil, err
	}
	out := []AttemptResult{}
	for _, x := range submissions {
		v := AttemptResult{Attempt: x.Attempt, Status: x.Status, Late: x.Late, SubmittedAt: x.SubmittedAt, Review: []ReviewItem{}}
		if t.Mode == modeGraded && x.Status == approved {
			v.FinalScore = x.FinalScore
		}
		// While work is still accepted, the answers would reach students who have not handed in yet. A task closed before its
		// deadline may open again, so its answers wait for the deadline as well.
		if t.Source == sourceExam && (s.reveal == "SETELAH_KIRIM" || s.reveal == "SETELAH_TENGGAT" && t.Closed && (t.DueAt == nil || time.Now().After(*t.DueAt)) || s.reveal == "SETELAH_APPROVE" && x.Status == approved) {
			v.Score, v.MaxScore, v.Review = x.Score, x.MaxScore, review(questions, x.Marks, seedOf(t.ID, p.id, x.Attempt))
		}
		out = append(out, v)
	}
	return out, nil
}

func (p pupil) detail(ctx context.Context, q db.Q, id string) (v StudentTaskDetail, err error) {
	v.Questions, v.Media = []StudentQuestion{}, []StudentMedia{}
	if v.StudentTask, err = p.task(ctx, q, id, ""); err != nil {
		return v, err
	}
	s, err := sharedOf(ctx, q, id)
	if err != nil {
		return v, err
	}
	var questions []studio.ExamQuestion
	switch v.Source {
	case sourceExam:
		if questions, err = s.questions(); err != nil {
			return v, err
		}
		if v.open() {
			v.Questions = forStudent(questions, seedOf(id, p.id, v.Attempts+1))
		}
	case sourceWorksheet:
		var w studio.Worksheet
		if err = json.Unmarshal(s.content, &w); err != nil {
			return v, err
		}
		v.Worksheet = worksheetFor(w, p.secret+id)
	default:
		for _, mediaID := range s.mediaIDs {
			m, err := studio.MediaOf(ctx, q, p.teacherID, mediaID)
			if httpx.IsCode(err, "MEDIA_NOT_FOUND") {
				continue
			}
			if err != nil {
				return v, err
			}
			v.Media = append(v.Media, StudentMedia{ID: m.ID, Kind: m.Kind, Title: m.Title, MediaContent: m.MediaContent})
		}
	}
	v.Results, err = p.results(ctx, q, v.StudentTask, s, questions)
	return v, err
}

// submit stores one attempt. Its number makes a repeated request harmless: the same answers find the attempt that is already there.
func (p pupil) submit(ctx context.Context, tx pgx.Tx, id string, attempt int, answers Answers) error {
	if _, err := tx.Exec(ctx, `select 1 from students where id = $1 for no key update`, p.id); err != nil {
		return err
	}
	t, err := p.task(ctx, tx, id, `for share of t`)
	if err != nil {
		return err
	}
	s, err := sharedOf(ctx, tx, id)
	if err != nil {
		return err
	}
	var questions []studio.ExamQuestion
	if t.Source == sourceExam {
		if questions, err = s.questions(); err != nil {
			return err
		}
	}
	kept := Answers{}
	for _, q := range questions {
		if a := answers[q.ID]; !a.empty() {
			kept[q.ID] = a
		}
	}
	if attempt <= t.Attempts {
		var stored Answers
		if err := tx.QueryRow(ctx, `select answers from class_submissions where assignment_id = $1 and student_id = $2 and attempt = $3`, id, p.id, attempt).Scan(&stored); err != nil {
			return err
		}
		if !maps.EqualFunc(stored, kept, func(a, b Answer) bool { return a.picked() == b.picked() && a.Text == b.Text }) {
			return errAttemptNo
		}
		return nil
	}
	switch {
	case t.Closed:
		return errDue
	case t.Attempts >= t.MaxAttempts:
		return errAttempts
	case attempt != t.Attempts+1:
		return errAttemptNo
	}
	late := t.DueAt != nil && time.Now().After(*t.DueAt)
	if t.Mode == modeRead {
		_, err = tx.Exec(ctx, `insert into class_submissions (assignment_id, student_id, attempt, status, late) values ($1, $2, $3, 'COMPLETED', $4)`, id, p.id, attempt, late)
		return err
	}
	marks := grade(questions, kept)
	score, most, complete := total(questions, marks)
	status := needsReview
	if complete {
		status = autoGraded
	}
	_, err = tx.Exec(ctx, `insert into class_submissions (assignment_id, student_id, attempt, status, late, answers, marks, score, max_score) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
		id, p.id, attempt, status, late, kept, marks, score, most)
	return err
}

type TaskPath struct {
	ID string `path:"id" format:"uuid"`
}

type studentTasks struct {
	Items []StudentTask `json:"items"`
}

func (s *Service) registerStudent() {
	op := func(id, method, path, summary string) huma.Operation {
		return httpx.Op(id, method, "/student/assignments"+path, summary, s.requireStudent)
	}
	huma.Register(s.api, op("listStudentTasks", http.MethodGet, "", "Tugas dan materi untuk siswa yang masuk"),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[studentTasks], error) {
			p := pupilFrom(ctx)
			rows, err := s.pool.Query(ctx, taskSQL+`order by t.due_at nulls last, t.created_at desc, t.id`, p.classroomID, p.id)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[StudentTask])
			return httpx.OK(studentTasks{Items: items}), err
		})

	huma.Register(s.api, op("getStudentTask", http.MethodGet, "/{id}", "Isi satu tugas dan hasil siswa sendiri"),
		func(ctx context.Context, in *TaskPath) (*httpx.Out[StudentTaskDetail], error) {
			v, err := pupilFrom(ctx).detail(ctx, s.pool, in.ID)
			return httpx.OK(v), err
		})

	type attemptInput struct {
		TaskPath
		Attempt int `path:"attempt" minimum:"1" maximum:"10"`
		Body    struct {
			StudentID string  `json:"studentId" format:"uuid" doc:"Siswa yang mengerjakan, karena perangkat bisa dipakai bergantian"`
			Answers   Answers `json:"answers" maxProperties:"80" doc:"Menurut id soal. Kosong untuk materi dan LKPD"`
		}
	}
	huma.Register(s.api, op("submitAttempt", http.MethodPut, "/{id}/attempts/{attempt}", "Kirim jawaban atau tandai selesai. Kiriman ulang yang sama tidak dihitung dua kali"),
		func(ctx context.Context, in *attemptInput) (*httpx.Out[StudentTaskDetail], error) {
			p := pupilFrom(ctx)
			if p.id != in.Body.StudentID {
				return nil, errSession
			}
			var v StudentTaskDetail
			err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) (err error) {
				if err = p.submit(ctx, tx, in.ID, in.Attempt, in.Body.Answers); err != nil {
					return err
				}
				v, err = p.detail(ctx, tx, in.ID)
				return err
			})
			return httpx.OK(v), err
		})

	type SharedMedia struct {
		TaskPath
		MediaID string `path:"mediaId" format:"uuid"`
	}
	// allowed keeps students to the media that their own class was given.
	allowed := func(ctx context.Context, in SharedMedia) error {
		var ok bool
		err := s.pool.QueryRow(ctx, `select exists (select 1 from class_assignments where id = $1 and classroom_id = $2 and status = 'PUBLISHED' and $3 = any(media_ids))`,
			in.ID, pupilFrom(ctx).classroomID, in.MediaID).Scan(&ok)
		if err == nil && !ok {
			err = errAssignment
		}
		return err
	}
	type pictureInput struct {
		SharedMedia
		Position int `path:"position" minimum:"0" maximum:"1000"`
	}
	huma.Register(s.api, op("getStudentPicture", http.MethodGet, "/{id}/media/{mediaId}/pictures/{position}", "Gambar satu bagian media yang dibagikan"),
		func(ctx context.Context, in *pictureInput) (*studio.Picture, error) {
			if err := allowed(ctx, in.SharedMedia); err != nil {
				return nil, err
			}
			return studio.PictureOf(ctx, s.pool, pupilFrom(ctx).teacherID, in.MediaID, in.Position)
		})

	type songInput struct {
		SharedMedia
		Number int `path:"number" minimum:"1" maximum:"8"`
	}
	song := op("getStudentSong", http.MethodGet, "/{id}/media/{mediaId}/songs/{number}", "Rekaman satu versi lagu yang dibagikan")
	song.Responses = studio.SongResponse()
	huma.Register(s.api, song, func(ctx context.Context, in *songInput) (*huma.StreamResponse, error) {
		if err := allowed(ctx, in.SharedMedia); err != nil {
			return nil, err
		}
		return studio.SongOf(ctx, s.pool, pupilFrom(ctx).teacherID, in.MediaID, in.Number)
	})
}
