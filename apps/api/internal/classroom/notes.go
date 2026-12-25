package classroom

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

const (
	noteLimit = 300
	noteP5    = "P5"
)

var (
	errNote      = httpx.Fail(http.StatusNotFound, "STUDENT_NOTE_NOT_FOUND", "Catatan tidak ditemukan.")
	errNoteLimit = httpx.Fail(http.StatusConflict, "STUDENT_NOTE_LIMIT_REACHED", "Siswa ini sudah punya 300 catatan. Hapus catatan lama terlebih dahulu.")
	errP5        = httpx.FailField("dimension", "Pilih dimensi dan predikat P5. Kategori lain tidak memakai keduanya.")
)

type Note struct {
	ID        string  `json:"id" format:"uuid"`
	StudentID string  `json:"studentId" format:"uuid"`
	Day       string  `json:"day" format:"date"`
	Category  string  `json:"category" enum:"POSITIF,PERLU_BIMBINGAN,P5"`
	Dimension *string `json:"dimension" enum:"BERIMAN,MANDIRI,GOTONG_ROYONG,BERNALAR_KRITIS,KREATIF,BERKEBINEKAAN"`
	Level     *string `json:"level" enum:"MB,B,BSH,SB"`
	Text      string  `json:"text"`
	Shareable bool    `json:"shareable" doc:"Boleh tampil di mini rapor dan pesan wali"`
	Version   int     `json:"version"`
}

type noteList struct {
	Items []Note `json:"items"`
	Total int    `json:"total"`
}

type NoteBody struct {
	Day       string  `json:"day" format:"date"`
	Category  string  `json:"category" enum:"POSITIF,PERLU_BIMBINGAN,P5"`
	Dimension *string `json:"dimension" enum:"BERIMAN,MANDIRI,GOTONG_ROYONG,BERNALAR_KRITIS,KREATIF,BERKEBINEKAAN"`
	Level     *string `json:"level" enum:"MB,B,BSH,SB"`
	Text      string  `json:"text" minLength:"1" maxLength:"400"`
	Shareable bool    `json:"shareable"`
}

func (b *NoteBody) check(me accounts.Account, c Classroom, st Student) error {
	if b.Text = strings.TrimSpace(b.Text); b.Text == "" {
		return httpx.FailField("text", "Wajib diisi")
	}
	if p5 := b.Category == noteP5; p5 != (b.Dimension != nil) || p5 != (b.Level != nil) {
		return errP5
	}
	if err := checkDay(me, c, b.Day); err != nil {
		return err
	}
	if !st.activeOn(b.Day) {
		return errLeft
	}
	return nil
}

const noteSQL = `select n.id, n.student_id, to_char(n.day, 'YYYY-MM-DD'), n.category, n.dimension, n.level, n.text, n.shareable, n.version
	from student_notes n join students s on s.id = n.student_id where s.classroom_id = $1 `

func oneNote(ctx context.Context, q db.Q, classroomID, id string) (Note, error) {
	rows, err := q.Query(ctx, noteSQL+`and n.id = $2`, classroomID, id)
	if err != nil {
		return Note{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Note])
	if errors.Is(err, pgx.ErrNoRows) {
		err = errNote
	}
	return v, err
}

func (c ClassroomDetail) student(id string) (Student, error) {
	for _, st := range c.Students {
		if st.ID == id {
			return st, nil
		}
	}
	return Student{}, errStudent
}

type P5Progress struct {
	Dimension string `json:"dimension" enum:"BERIMAN,MANDIRI,GOTONG_ROYONG,BERNALAR_KRITIS,KREATIF,BERKEBINEKAAN"`
	Level     string `json:"level" enum:"MB,B,BSH,SB"`
	Day       string `json:"day" format:"date"`
}

type StudentRecap struct {
	StudentID string       `json:"studentId" format:"uuid"`
	P5        []P5Progress `json:"p5" doc:"Predikat terbaru tiap dimensi"`
	Recent    []Note       `json:"recent" doc:"Tiga catatan terbaru selain P5"`
}

type recapList struct {
	Items []StudentRecap `json:"items"`
}

// NoteFilter is shared by the list and the recap. With shareable on, private notes never leave the server.
type NoteFilter struct {
	ClassroomPath
	StudentID string `query:"studentId" format:"uuid"`
	Semester  int    `query:"semester" enum:"0,1,2"`
	Shareable bool   `query:"shareable" doc:"Hanya catatan yang boleh dibagikan"`
}

const noteFilterSQL = `and ($2::uuid is null or n.student_id = $2) and ($3::int = 0 or semester_of(n.day) = $3) and (n.shareable or not $4) `

func (f NoteFilter) args() []any { return []any{f.ID, null(f.StudentID), f.Semester, f.Shareable} }

func (s *Service) registerNotes() {
	type noteListInput struct {
		NoteFilter
		Category  string `query:"category" enum:",POSITIF,PERLU_BIMBINGAN,P5"`
		Dimension string `query:"dimension" enum:",BERIMAN,MANDIRI,GOTONG_ROYONG,BERNALAR_KRITIS,KREATIF,BERKEBINEKAAN"`
	}
	huma.Register(s.api, s.reading("listStudentNotes", "/classrooms/{id}/notes", "Catatan siswa, terbaru dulu, paling banyak 200"),
		func(ctx context.Context, in *noteListInput) (*httpx.Out[noteList], error) {
			v := noteList{}
			err := s.snapshot(ctx, func(tx pgx.Tx, me accounts.Account) error {
				if _, err := Own(ctx, tx, me.ID, in.ID); err != nil {
					return err
				}
				const more = noteFilterSQL + `and ($5 = '' or n.category = $5) and ($6 = '' or n.dimension = $6) `
				args := append(in.args(), in.Category, in.Dimension)
				if err := tx.QueryRow(ctx, `select count(*) from student_notes n join students s on s.id = n.student_id where s.classroom_id = $1 `+more, args...).Scan(&v.Total); err != nil {
					return err
				}
				rows, err := tx.Query(ctx, noteSQL+more+`order by n.day desc, n.created_at desc, n.id limit 200`, args...)
				if err != nil {
					return err
				}
				v.Items, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Note])
				return err
			})
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.reading("getNoteRecap", "/classrooms/{id}/notes/recap", "Perkembangan P5 dan catatan terbaru per siswa"),
		func(ctx context.Context, in *NoteFilter) (*httpx.Out[recapList], error) {
			v := recapList{Items: []StudentRecap{}}
			err := s.snapshot(ctx, func(tx pgx.Tx, me accounts.Account) error {
				c, err := detail(ctx, tx, me.ID, in.ID)
				if err != nil {
					return err
				}
				rows, err := tx.Query(ctx, noteSQL+noteFilterSQL+`order by n.day desc, n.created_at desc, n.id`, in.args()...)
				if err != nil {
					return err
				}
				notes, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Note])
				if err != nil {
					return err
				}
				for _, st := range c.Students {
					if in.StudentID == "" || in.StudentID == st.ID {
						v.Items = append(v.Items, recap(st.ID, notes))
					}
				}
				return nil
			})
			return httpx.OK(v), err
		})

	type noteCreateInput struct {
		ClassroomPath
		Body struct {
			NoteBody
			ID        string `json:"id" format:"uuid" doc:"Dibuat klien, sehingga kiriman ulang tidak menambah catatan kedua"`
			StudentID string `json:"studentId" format:"uuid"`
		}
	}
	huma.Register(s.api, s.writing("createStudentNote", http.MethodPost, "/classrooms/{id}/notes", "Tambah catatan siswa"),
		func(ctx context.Context, in *noteCreateInput) (*httpx.Out[Note], error) {
			var v Note
			err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				c, err := detail(ctx, tx, me.ID, in.ID)
				if err != nil {
					return err
				}
				if v, err = oneNote(ctx, tx, c.ID, in.Body.ID); err == nil {
					return nil
				}
				st, err := c.student(in.Body.StudentID)
				if err != nil {
					return err
				}
				b := in.Body.NoteBody
				if err := b.check(me, c.Classroom, st); err != nil {
					return err
				}
				var count int
				if err := tx.QueryRow(ctx, `select count(*) from student_notes where student_id = $1`, st.ID).Scan(&count); err != nil {
					return err
				}
				if count >= noteLimit {
					return errNoteLimit
				}
				if _, err := tx.Exec(ctx, `insert into student_notes (id, student_id, day, category, dimension, level, text, shareable) values ($1, $2, $3::date, $4, $5, $6, $7, $8)`,
					in.Body.ID, st.ID, b.Day, b.Category, b.Dimension, b.Level, b.Text, b.Shareable); err != nil {
					if db.IsUnique(err, "student_notes_pkey") {
						return errNote
					}
					return err
				}
				v, err = oneNote(ctx, tx, c.ID, in.Body.ID)
				return err
			})
			return httpx.OK(v), err
		})

	type NotePath struct {
		ClassroomPath
		NoteID string `path:"noteId" format:"uuid"`
	}
	type noteUpdateInput struct {
		NotePath
		Body struct {
			NoteBody
			Version int `json:"version"`
		}
	}
	huma.Register(s.api, s.writing("updateStudentNote", http.MethodPut, "/classrooms/{id}/notes/{noteId}", "Ubah catatan siswa"),
		func(ctx context.Context, in *noteUpdateInput) (*httpx.Out[Note], error) {
			var v Note
			err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				c, err := detail(ctx, tx, me.ID, in.ID)
				if err != nil {
					return err
				}
				if v, err = oneNote(ctx, tx, c.ID, in.NoteID); err != nil {
					return err
				}
				st, err := c.student(v.StudentID)
				if err != nil {
					return err
				}
				b := in.Body.NoteBody
				if err := b.check(me, c.Classroom, st); err != nil {
					return err
				}
				if err := updated(ctx, tx, `update student_notes set version = version + 1, day = $3::date, category = $4, dimension = $5, level = $6, text = $7, shareable = $8 where id = $1 and version = $2`,
					v.ID, in.Body.Version, b.Day, b.Category, b.Dimension, b.Level, b.Text, b.Shareable); err != nil {
					return err
				}
				v, err = oneNote(ctx, tx, c.ID, v.ID)
				return err
			})
			return httpx.OK(v), err
		})

	type noteDeleteInput struct {
		NotePath
		Version int `query:"version" required:"true"`
	}
	huma.Register(s.api, s.writing("deleteStudentNote", http.MethodDelete, "/classrooms/{id}/notes/{noteId}", "Hapus catatan siswa"),
		func(ctx context.Context, in *noteDeleteInput) (*struct{}, error) {
			return nil, s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				if _, err := Own(ctx, tx, me.ID, in.ID); err != nil {
					return err
				}
				if _, err := oneNote(ctx, tx, in.ID, in.NoteID); err != nil {
					return err
				}
				return updated(ctx, tx, `delete from student_notes where id = $1 and version = $2`, in.NoteID, in.Version)
			})
		})
}

var dimensions = []string{"BERIMAN", "MANDIRI", "GOTONG_ROYONG", "BERNALAR_KRITIS", "KREATIF", "BERKEBINEKAAN"}

// recap expects notes with the newest first.
func recap(studentID string, notes []Note) StudentRecap {
	v := StudentRecap{StudentID: studentID, P5: []P5Progress{}, Recent: []Note{}}
	latest := map[string]Note{}
	for _, n := range notes {
		if n.StudentID != studentID {
			continue
		}
		if n.Category != noteP5 {
			if len(v.Recent) < 3 {
				v.Recent = append(v.Recent, n)
			}
		} else if _, seen := latest[*n.Dimension]; !seen {
			latest[*n.Dimension] = n
		}
	}
	for _, d := range dimensions {
		if n, ok := latest[d]; ok {
			v.P5 = append(v.P5, P5Progress{Dimension: d, Level: *n.Level, Day: n.Day})
		}
	}
	return v
}
