package classroom

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

// defaultThreshold is the number of Alpa in one month that puts a student on the attention list.
const defaultThreshold = 3

var (
	errEmptyClass = httpx.Fail(http.StatusConflict, "CLASSROOM_EMPTY", "Kelas belum punya siswa aktif pada tanggal ini.")
	errMarkTwice  = httpx.FailField("marks", "Isi satu status untuk tiap siswa.")
	errPeriod     = httpx.FailField("month", "Pilih bulan atau semester.")
)

type Mark struct {
	StudentID string `json:"studentId" format:"uuid"`
	Status    string `json:"status" enum:"H,S,I,A"`
	Note      string `json:"note" maxLength:"120"`
}

type Sheet struct {
	Day      string    `json:"day" format:"date"`
	Version  int       `json:"version" doc:"0 selama absensi tanggal ini belum disimpan"`
	Students []Student `json:"students" doc:"Siswa aktif pada tanggal ini, dan yang sudah tercatat"`
	Marks    []Mark    `json:"marks" doc:"Urutan sama dengan students. Bawaannya Hadir"`
}

func readSheet(ctx context.Context, q db.Q, classroomID, day string) (Sheet, error) {
	v := Sheet{Day: day, Students: []Student{}, Marks: []Mark{}}
	err := q.QueryRow(ctx, `select version from attendance_sheets where classroom_id = $1 and day = $2::date`, classroomID, day).Scan(&v.Version)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return v, err
	}
	rows, err := q.Query(ctx, `select student_id, status, note from attendance_marks where classroom_id = $1 and day = $2::date`, classroomID, day)
	if err != nil {
		return v, err
	}
	stored, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Mark])
	if err != nil {
		return v, err
	}
	byStudent := map[string]Mark{}
	for _, m := range stored {
		byStudent[m.StudentID] = m
	}
	all, err := roster(ctx, q, classroomID)
	if err != nil {
		return v, err
	}
	for _, st := range all {
		m, recorded := byStudent[st.ID]
		if !recorded && !st.activeOn(day) {
			continue
		}
		if !recorded {
			m = Mark{StudentID: st.ID, Status: "H"}
		}
		v.Students, v.Marks = append(v.Students, st), append(v.Marks, m)
	}
	return v, nil
}

// writeSheet replaces the marks of one day. Active students without a mark are stored as present,
// which keeps "present" apart from "never recorded".
func writeSheet(ctx context.Context, tx pgx.Tx, classroomID, day string, version int, marks []Mark) error {
	students, err := roster(ctx, tx, classroomID)
	if err != nil {
		return err
	}
	given := map[string]Mark{}
	for _, m := range marks {
		if _, twice := given[m.StudentID]; twice {
			return errMarkTwice
		}
		given[m.StudentID] = m
	}
	var rows [][]any
	for _, st := range students {
		m, sent := given[st.ID]
		delete(given, st.ID)
		if !st.activeOn(day) {
			if sent {
				return errLeft
			}
			continue
		}
		if !sent {
			m.Status = "H"
		}
		rows = append(rows, []any{classroomID, day, st.ID, m.Status, strings.Join(strings.Fields(m.Note), " ")})
	}
	if len(given) > 0 {
		return errStudent
	}
	if len(rows) == 0 {
		return errEmptyClass
	}
	if version == 0 {
		err = updated(ctx, tx, `insert into attendance_sheets (classroom_id, day) values ($1, $2::date) on conflict do nothing`, classroomID, day)
	} else {
		err = updated(ctx, tx, `update attendance_sheets set version = version + 1 where classroom_id = $1 and day = $2::date and version = $3`, classroomID, day, version)
	}
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `delete from attendance_marks where classroom_id = $1 and day = $2::date`, classroomID, day); err != nil {
		return err
	}
	batch := &pgx.Batch{}
	for _, row := range rows {
		batch.Queue(`insert into attendance_marks (classroom_id, day, student_id, status, note) values ($1, $2::date, $3, $4, $5)`, row...)
	}
	return tx.SendBatch(ctx, batch).Close()
}

type AttendanceRow struct {
	StudentID   string   `json:"studentId" format:"uuid"`
	Days        int      `json:"days"`
	H           int      `json:"H"`
	S           int      `json:"S"`
	I           int      `json:"I"`
	A           int      `json:"A"`
	PresentRate *float64 `json:"presentRate"`
}

type Attention struct {
	StudentID string `json:"studentId" format:"uuid"`
	Name      string `json:"name"`
	Month     string `json:"month" doc:"YYYY-MM"`
	Absences  int    `json:"absences"`
}

type AttendanceSummary struct {
	From         string          `json:"from" format:"date"`
	To           string          `json:"to" format:"date"`
	Threshold    int             `json:"threshold"`
	RecordedDays int             `json:"recordedDays"`
	AverageRate  *float64        `json:"averageRate" doc:"Rata-rata persen hadir per siswa"`
	Roster       []Student       `json:"roster"`
	Students     []AttendanceRow `json:"students" doc:"Urutan sama dengan roster"`
	Attention    []Attention     `json:"attention"`
}

// attendanceSummary ignores marks from the day a student left onwards.
func attendanceSummary(ctx context.Context, q db.Q, c ClassroomDetail, from, to string, threshold int) (AttendanceSummary, error) {
	v := AttendanceSummary{From: from, To: to, Threshold: threshold, Roster: c.Students}
	if err := q.QueryRow(ctx, `select (select count(*) from attendance_sheets where classroom_id = $1 and day between $2::date and $3::date),
			(select round(avg(rate) * 100, 2)::float8 from (select avg(case m.status when 'H' then 1.0 else 0 end) as rate from attendance_marks m join students s on s.id = m.student_id
				where m.classroom_id = $1 and m.day between $2::date and $3::date and (s.left_on is null or m.day < s.left_on) group by s.id) r)`,
		c.ID, from, to).Scan(&v.RecordedDays, &v.AverageRate); err != nil {
		return v, err
	}
	rows, err := q.Query(ctx, `select s.id, count(m.day), count(*) filter (where m.status = 'H'), count(*) filter (where m.status = 'S'), count(*) filter (where m.status = 'I'), count(*) filter (where m.status = 'A'),
			round(100.0 * count(*) filter (where m.status = 'H') / nullif(count(m.day), 0), 2)::float8
		from students s left join attendance_marks m on m.student_id = s.id and m.day between $2::date and $3::date and (s.left_on is null or m.day < s.left_on)
		where s.classroom_id = $1 group by s.id order by s.roll_number`, c.ID, from, to)
	if err != nil {
		return v, err
	}
	if v.Students, err = pgx.CollectRows(rows, pgx.RowToStructByPos[AttendanceRow]); err != nil {
		return v, err
	}
	rows, err = q.Query(ctx, `select s.id, s.name, to_char(m.day, 'YYYY-MM'), count(*) from students s join attendance_marks m on m.student_id = s.id
		where s.classroom_id = $1 and m.status = 'A' and m.day between $2::date and $3::date and (s.left_on is null or m.day < s.left_on)
		group by s.id, 3 having count(*) >= $4 order by s.roll_number, 3`, c.ID, from, to, threshold)
	if err != nil {
		return v, err
	}
	v.Attention, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Attention])
	return v, err
}

func semesterRange(year, semester int) (from, to string) {
	if semester == 1 {
		return fmt.Sprintf("%d-07-01", year), fmt.Sprintf("%d-12-31", year)
	}
	return fmt.Sprintf("%d-01-01", year+1), fmt.Sprintf("%d-06-30", year+1)
}

func (s *Service) registerAttendance() {
	type summaryInput struct {
		ClassroomPath
		Month     string `query:"month" pattern:"^20[0-9]{2}-(0[1-9]|1[0-2])$" patternDescription:"YYYY-MM"`
		Semester  int    `query:"semester" enum:"0,1,2"`
		Threshold int    `query:"threshold" minimum:"1" maximum:"31" default:"3"`
	}
	huma.Register(s.api, s.reading("getAttendanceSummary", "/classrooms/{id}/attendance", "Rekap absensi per bulan atau semester"),
		func(ctx context.Context, in *summaryInput) (*httpx.Out[AttendanceSummary], error) {
			if (in.Month == "") == (in.Semester == 0) {
				return nil, errPeriod
			}
			var v AttendanceSummary
			err := s.snapshot(ctx, func(tx pgx.Tx, me accounts.Account) error {
				c, err := detail(ctx, tx, me.ID, in.ID)
				if err != nil {
					return err
				}
				from, to := monthRange(in.Month)
				if in.Month == "" {
					from, to = semesterRange(c.AcademicYear, in.Semester)
				}
				v, err = attendanceSummary(ctx, tx, c, from, to, in.Threshold)
				return err
			})
			return httpx.OK(v), err
		})

	type DayPath struct {
		ClassroomPath
		Day string `path:"day" format:"date"`
	}
	huma.Register(s.api, s.reading("getAttendanceSheet", "/classrooms/{id}/attendance/{day}", "Absensi kelas pada satu tanggal"),
		func(ctx context.Context, in *DayPath) (*httpx.Out[Sheet], error) {
			var v Sheet
			err := s.snapshot(ctx, func(tx pgx.Tx, me accounts.Account) error {
				if _, err := Own(ctx, tx, me.ID, in.ID); err != nil {
					return err
				}
				var err error
				v, err = readSheet(ctx, tx, in.ID, in.Day)
				return err
			})
			return httpx.OK(v), err
		})

	type sheetInput struct {
		DayPath
		Body SheetBody
	}
	huma.Register(s.api, s.writing("saveAttendanceSheet", http.MethodPut, "/classrooms/{id}/attendance/{day}", "Simpan absensi satu tanggal"),
		func(ctx context.Context, in *sheetInput) (*httpx.Out[Sheet], error) {
			var v Sheet
			err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				c, err := Own(ctx, tx, me.ID, in.ID)
				if err != nil {
					return err
				}
				if err := checkDay(me, c, in.Day); err != nil {
					return err
				}
				if err := writeSheet(ctx, tx, c.ID, in.Day, in.Body.Version, in.Body.Marks); err != nil {
					return err
				}
				v, err = readSheet(ctx, tx, c.ID, in.Day)
				return err
			})
			return httpx.OK(v), err
		})
}

type SheetBody struct {
	Version int    `json:"version" doc:"Versi yang dilihat guru. 0 bila belum ada"`
	Marks   []Mark `json:"marks" maxItems:"60"`
}
