package classroom

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

const slotLimit = 100

var (
	errSlot          = httpx.Fail(http.StatusNotFound, "SCHEDULE_NOT_FOUND", "Jadwal tidak ditemukan.")
	errSlotLimit     = httpx.Fail(http.StatusConflict, "SCHEDULE_SLOT_LIMIT", "Maksimal 100 jadwal per semester.")
	errSlotLogs      = httpx.Fail(http.StatusConflict, "SCHEDULE_HAS_TEACHING_LOGS", "Jadwal ini sudah punya jurnal mengajar. Hapus jurnalnya dulu atau biarkan jadwal tetap ada.")
	errOverlap       = httpx.FailField("start", "Jam ini bertabrakan dengan jadwal mengajar lain.")
	errClockOrder    = httpx.FailField("end", "Jam selesai harus setelah jam mulai.")
	errClassroomYear = httpx.FailField("classroomId", "Pilih kelas dari tahun ajaran yang sama dengan jadwal.")
	errPickSubject   = httpx.FailField("subjectId", "Pilih mapel, atau isi nama mapel pertama.")
)

type Slot struct {
	ID           string  `json:"id" format:"uuid"`
	AcademicYear int     `json:"academicYear"`
	Semester     int     `json:"semester" enum:"1,2"`
	SubjectID    string  `json:"subjectId" format:"uuid"`
	Subject      string  `json:"subject"`
	ClassName    string  `json:"className"`
	ClassroomID  *string `json:"classroomId" format:"uuid" doc:"Kelas pribadi yang ditautkan untuk absensi"`
	Weekday      int     `json:"weekday" minimum:"1" maximum:"6"`
	Start        int     `json:"start" doc:"Menit sejak tengah malam"`
	End          int     `json:"end"`
	Version      int     `json:"version"`
}

type slotList struct {
	Items []Slot `json:"items"`
}

const slotSQL = `select l.id, l.academic_year, l.semester, l.subject_id, s.name, l.class_name, l.classroom_id, l.weekday, l.start_minute, l.end_minute, l.version
	from schedule_slots l join subjects s on s.id = l.subject_id where l.account_id = $1 `

func slots(ctx context.Context, q db.Q, me string, year, semester int) ([]Slot, error) {
	rows, err := q.Query(ctx, slotSQL+`and l.academic_year = $2 and l.semester = $3 order by l.weekday, l.start_minute, l.id`, me, year, semester)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Slot])
}

func ownSlot(ctx context.Context, q db.Q, me, id string) (Slot, error) {
	rows, err := q.Query(ctx, slotSQL+`and l.id = $2`, me, id)
	if err != nil {
		return Slot{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Slot])
	if errors.Is(err, pgx.ErrNoRows) {
		err = errSlot
	}
	return v, err
}

type SlotBody struct {
	SubjectID   string  `json:"subjectId,omitempty" format:"uuid"`
	ClassName   string  `json:"className" minLength:"1" maxLength:"80"`
	ClassroomID *string `json:"classroomId" format:"uuid"`
	Weekday     int     `json:"weekday" minimum:"1" maximum:"6"`
	Start       int     `json:"start" minimum:"0" maximum:"1439"`
	End         int     `json:"end" minimum:"0" maximum:"1439"`
}

// check validates a slot against the rest of the teacher's semester. except is the slot being edited.
func (b *SlotBody) check(ctx context.Context, tx pgx.Tx, me string, year, semester int, except *string) (err error) {
	if b.ClassName, err = line("className", b.ClassName); err != nil {
		return err
	}
	if b.Start >= b.End {
		return errClockOrder
	}
	if b.ClassroomID != nil {
		c, err := Own(ctx, tx, me, *b.ClassroomID)
		if err != nil {
			return err
		}
		if c.AcademicYear != year {
			return errClassroomYear
		}
	}
	var overlaps bool
	err = tx.QueryRow(ctx, `select exists (select 1 from schedule_slots where account_id = $1 and academic_year = $2 and semester = $3
		and weekday = $4 and start_minute < $6 and end_minute > $5 and ($7::uuid is null or id <> $7))`, me, year, semester, b.Weekday, b.Start, b.End, except).Scan(&overlaps)
	if err == nil && overlaps {
		return errOverlap
	}
	return err
}

func (s *Service) registerSchedule() {
	type termInput struct {
		Year     int `query:"year" required:"true" minimum:"2000" maximum:"2100"`
		Semester int `query:"semester" required:"true" enum:"1,2"`
	}
	huma.Register(s.api, s.reading("getSchedule", "/schedule", "Jadwal mengajar pribadi satu semester"),
		func(ctx context.Context, in *termInput) (*httpx.Out[slotList], error) {
			items, err := slots(ctx, s.pool, accounts.From(ctx).ID, in.Year, in.Semester)
			return httpx.OK(slotList{Items: items}), err
		})

	type slotCreateInput struct {
		Body struct {
			SlotBody
			AcademicYear int    `json:"academicYear" minimum:"2000" maximum:"2100"`
			Semester     int    `json:"semester" enum:"1,2"`
			NewSubject   string `json:"newSubject,omitempty" maxLength:"80" doc:"Membuat mapel sekaligus, sebagai ganti subjectId"`
		}
	}
	huma.Register(s.api, s.writing("createSlot", http.MethodPost, "/schedule/slots", "Tambah jadwal"),
		func(ctx context.Context, in *slotCreateInput) (*httpx.Out[Slot], error) {
			var v Slot
			err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				b := in.Body
				if (b.SubjectID == "") == (b.NewSubject == "") {
					return errPickSubject
				}
				if err := b.check(ctx, tx, me.ID, b.AcademicYear, b.Semester, nil); err != nil {
					return err
				}
				existing, err := slots(ctx, tx, me.ID, b.AcademicYear, b.Semester)
				if err != nil {
					return err
				}
				if len(existing) >= slotLimit {
					return errSlotLimit
				}
				subject := Subject{ID: b.SubjectID}
				if b.NewSubject != "" {
					subject, err = createSubject(ctx, tx, me.ID, b.NewSubject)
				} else {
					_, err = ownSubject(ctx, tx, me.ID, b.SubjectID)
				}
				if err != nil {
					return err
				}
				var id string
				if err := tx.QueryRow(ctx, `insert into schedule_slots (account_id, academic_year, semester, subject_id, class_name, classroom_id, weekday, start_minute, end_minute)
					values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`, me.ID, b.AcademicYear, b.Semester, subject.ID, b.ClassName, b.ClassroomID, b.Weekday, b.Start, b.End).Scan(&id); err != nil {
					return err
				}
				v, err = ownSlot(ctx, tx, me.ID, id)
				return err
			})
			return httpx.OK(v), err
		})

	type SlotPath struct {
		ID string `path:"id" format:"uuid"`
	}
	type slotUpdateInput struct {
		SlotPath
		Body struct {
			SlotBody
			Version int `json:"version"`
		}
	}
	huma.Register(s.api, s.writing("updateSlot", http.MethodPut, "/schedule/slots/{id}", "Ubah jadwal atau tautan kelasnya"),
		func(ctx context.Context, in *slotUpdateInput) (*httpx.Out[Slot], error) {
			var v Slot
			err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				old, err := ownSlot(ctx, tx, me.ID, in.ID)
				if err != nil {
					return err
				}
				b := in.Body
				if _, err := ownSubject(ctx, tx, me.ID, b.SubjectID); err != nil {
					return errPickSubject
				}
				if err := b.check(ctx, tx, me.ID, old.AcademicYear, old.Semester, &old.ID); err != nil {
					return err
				}
				if err := updated(ctx, tx, `update schedule_slots set version = version + 1, subject_id = $3, class_name = $4, classroom_id = $5, weekday = $6, start_minute = $7, end_minute = $8
					where id = $1 and version = $2`, old.ID, b.Version, b.SubjectID, b.ClassName, b.ClassroomID, b.Weekday, b.Start, b.End); err != nil {
					return err
				}
				v, err = ownSlot(ctx, tx, me.ID, old.ID)
				return err
			})
			return httpx.OK(v), err
		})

	type slotDeleteInput struct {
		SlotPath
		Version int `query:"version" required:"true"`
	}
	huma.Register(s.api, s.writing("deleteSlot", http.MethodDelete, "/schedule/slots/{id}", "Hapus jadwal yang belum punya jurnal"),
		func(ctx context.Context, in *slotDeleteInput) (*struct{}, error) {
			return nil, s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				if _, err := ownSlot(ctx, tx, me.ID, in.ID); err != nil {
					return err
				}
				err := updated(ctx, tx, `delete from schedule_slots where id = $1 and version = $2`, in.ID, in.Version)
				if db.IsForeignKey(err) {
					err = errSlotLogs
				}
				return err
			})
		})
}
