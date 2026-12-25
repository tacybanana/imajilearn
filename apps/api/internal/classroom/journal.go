package classroom

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/xlsx"
)

const (
	taught   = "TAUGHT"
	replaced = "REPLACED"
)

var (
	errLog         = httpx.Fail(http.StatusNotFound, "TEACHING_LOG_NOT_FOUND", "Jurnal mengajar tidak ditemukan.")
	errReason      = httpx.FailField("reason", "Isi alasan tidak terlaksana atau keterangan penggantian.")
	errTerm        = httpx.Fail(http.StatusUnprocessableEntity, "DATE_OUTSIDE_TERM", "Tanggal ini di luar semester jadwal. Buka jadwal semester itu untuk mencatat.")
	errWeekday     = httpx.Fail(http.StatusUnprocessableEntity, "DAY_MISMATCH", `Tanggal ini bukan hari jadwalnya. Untuk hari lain pilih status "Diganti".`)
	errNoClassroom = httpx.Fail(http.StatusConflict, "SLOT_CLASSROOM_REQUIRED", "Tautkan kelas ke jadwal ini sebelum mengisi absensi.")

	weekdays  = []string{"Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"}
	months    = []string{"Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"}
	logStatus = map[string]string{taught: "Terlaksana", "NOT_TAUGHT": "Tidak terlaksana", replaced: "Diganti"}
)

type LogBody struct {
	Version         int    `json:"version" doc:"0 bila jurnal belum ada"`
	Status          string `json:"status" enum:"TAUGHT,NOT_TAUGHT,REPLACED"`
	Reason          string `json:"reason" maxLength:"200"`
	Topic           string `json:"topic" maxLength:"200"`
	Implementation  string `json:"implementation" maxLength:"1000"`
	Reflection      string `json:"reflection" maxLength:"1000"`
	ShareReflection bool   `json:"shareReflection" doc:"Refleksi hanya dibagikan bila guru memilihnya"`
	Links
}

func (b *LogBody) clean() error {
	b.Reason, b.Topic = strings.Join(strings.Fields(b.Reason), " "), strings.Join(strings.Fields(b.Topic), " ")
	b.Implementation, b.Reflection = strings.TrimSpace(b.Implementation), strings.TrimSpace(b.Reflection)
	if b.Status == taught {
		b.Reason = ""
	} else if b.Reason == "" {
		return errReason
	}
	return nil
}

type Presence struct {
	H int `json:"H"`
	S int `json:"S"`
	I int `json:"I"`
	A int `json:"A"`
}

type TeachingLog struct {
	ID              string    `json:"id" format:"uuid"`
	SlotID          string    `json:"slotId" format:"uuid"`
	ClassroomID     *string   `json:"classroomId" format:"uuid"`
	Day             string    `json:"day" format:"date"`
	ClassName       string    `json:"className"`
	Subject         string    `json:"subject"`
	Weekday         int       `json:"weekday"`
	Start           int       `json:"start"`
	End             int       `json:"end"`
	Status          string    `json:"status" enum:"TAUGHT,NOT_TAUGHT,REPLACED"`
	Reason          string    `json:"reason"`
	Topic           string    `json:"topic"`
	Implementation  string    `json:"implementation"`
	Reflection      string    `json:"reflection"`
	ShareReflection bool      `json:"shareReflection"`
	Version         int       `json:"version"`
	Presence        *Presence `json:"presence"`
	Links
}

const logSQL = `select l.id, l.slot_id, l.classroom_id, to_char(l.day, 'YYYY-MM-DD'), l.class_name, l.subject, l.weekday, l.start_minute, l.end_minute,
		l.status, l.reason, l.topic, l.implementation, l.reflection, l.share_reflection, l.version,
		(select jsonb_build_object('H', count(*) filter (where m.status = 'H'), 'S', count(*) filter (where m.status = 'S'), 'I', count(*) filter (where m.status = 'I'), 'A', count(*) filter (where m.status = 'A'))
			from attendance_marks m where m.classroom_id = l.classroom_id and m.day = l.day having count(*) > 0),
		l.material_id, l.worksheet_id, l.exam_id
	from teaching_logs l join schedule_slots s on s.id = l.slot_id where l.account_id = $1 `

func oneLog(ctx context.Context, q db.Q, where string, args ...any) (*TeachingLog, error) {
	rows, err := q.Query(ctx, logSQL+where, args...)
	if err != nil {
		return nil, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToAddrOfStructByPos[TeachingLog])
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return v, err
}

// Session is one lesson on one day: the journal entry and, when a class is linked, its attendance.
type Session struct {
	Day       string       `json:"day" format:"date"`
	Slot      Slot         `json:"slot"`
	Classroom *Classroom   `json:"classroom"`
	Log       *TeachingLog `json:"log"`
	Sheet     *Sheet       `json:"sheet"`
}

func readSession(ctx context.Context, q db.Q, me accounts.Account, slotID, day string) (v Session, err error) {
	v.Day = day
	if v.Slot, err = ownSlot(ctx, q, me.ID, slotID); err != nil {
		return v, err
	}
	if day > today(me) {
		return v, errFuture
	}
	if year, semester := termOf(day); year != v.Slot.AcademicYear || semester != v.Slot.Semester {
		return v, errTerm
	}
	if v.Log, err = oneLog(ctx, q, `and l.slot_id = $2 and l.day = $3::date`, me.ID, slotID, day); err != nil {
		return v, err
	}
	if v.Slot.ClassroomID != nil {
		c, err := own(ctx, q, me.ID, *v.Slot.ClassroomID)
		if err != nil {
			return v, err
		}
		sheet, err := readSheet(ctx, q, c.ID, day)
		if err != nil {
			return v, err
		}
		v.Classroom, v.Sheet = &c, &sheet
	}
	return v, nil
}

// checkWeekday uses the weekday copied into an existing log, because the timetable may have moved since.
func checkWeekday(status, day string, weekday int) error {
	d, _ := time.Parse(time.DateOnly, day)
	if status != replaced && int(d.Weekday()) != weekday {
		return errWeekday
	}
	return nil
}

type MissingLesson struct {
	SlotID    string `json:"slotId" format:"uuid"`
	Day       string `json:"day" format:"date"`
	ClassName string `json:"className"`
	Subject   string `json:"subject"`
	Weekday   int    `json:"weekday"`
	Start     int    `json:"start"`
	End       int    `json:"end"`
}

type Journal struct {
	Month   string          `json:"month"`
	Today   string          `json:"today" format:"date"`
	Logs    []TeachingLog   `json:"logs"`
	Missing []MissingLesson `json:"missing" doc:"Jadwal yang sudah lewat tanpa jurnal"`
}

type JournalFilter struct {
	Month       string `query:"month" required:"true" pattern:"^20[0-9]{2}-(0[1-9]|1[0-2])$" patternDescription:"YYYY-MM"`
	ClassroomID string `query:"classroomId" format:"uuid"`
	SubjectID   string `query:"subjectId" format:"uuid"`
}

func monthRange(month string) (from, to string) {
	first, _ := time.Parse("2006-01", month)
	return first.Format(time.DateOnly), first.AddDate(0, 1, -1).Format(time.DateOnly)
}

func null(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func journal(ctx context.Context, q db.Q, me accounts.Account, f JournalFilter) (v Journal, err error) {
	v = Journal{Month: f.Month, Today: today(me)}
	from, to := monthRange(f.Month)
	rows, err := q.Query(ctx, logSQL+`and l.day between $2::date and $3::date and ($4::uuid is null or l.classroom_id = $4) and ($5::uuid is null or s.subject_id = $5)
		order by l.day, l.start_minute, l.id`, me.ID, from, to, null(f.ClassroomID), null(f.SubjectID))
	if err != nil {
		return v, err
	}
	if v.Logs, err = pgx.CollectRows(rows, pgx.RowToStructByPos[TeachingLog]); err != nil {
		return v, err
	}
	year, semester := termOf(from)
	rows, err = q.Query(ctx, `select l.id, to_char(d, 'YYYY-MM-DD'), l.class_name, s.name, l.weekday, l.start_minute, l.end_minute
		from schedule_slots l join subjects s on s.id = l.subject_id
		join generate_series($4::date::timestamp, least($5::date, $6::date)::timestamp, interval '1 day') d on extract(dow from d) = l.weekday
		where l.account_id = $1 and l.academic_year = $2 and l.semester = $3 and ($7::uuid is null or l.classroom_id = $7) and ($8::uuid is null or l.subject_id = $8)
			and not exists (select 1 from teaching_logs t where t.slot_id = l.id and t.day = d::date)
		order by d, l.start_minute, l.id`, me.ID, year, semester, from, to, v.Today, null(f.ClassroomID), null(f.SubjectID))
	if err != nil {
		return v, err
	}
	v.Missing, err = pgx.CollectRows(rows, pgx.RowToStructByPos[MissingLesson])
	return v, err
}

func clock(minute int) string { return fmt.Sprintf("%02d:%02d", minute/60, minute%60) }

func weekdayName(day string) string {
	d, _ := time.Parse(time.DateOnly, day)
	return weekdays[d.Weekday()]
}

func (v Journal) workbook() (*httpx.File, error) {
	logs := [][]any{{"No", "Tanggal", "Hari", "Jam", "Kelas", "Mapel", "Status", "Alasan", "Topik/TP", "Keterlaksanaan", "Refleksi", "Hadir", "Sakit", "Izin", "Alpa"}}
	for i, l := range v.Logs {
		row := []any{i + 1, l.Day, weekdayName(l.Day), clock(l.Start) + "–" + clock(l.End), l.ClassName, l.Subject, logStatus[l.Status], l.Reason, l.Topic, l.Implementation, l.Reflection}
		if p := l.Presence; p != nil {
			row = append(row, p.H, p.S, p.I, p.A)
		} else {
			row = append(row, "–", "–", "–", "–")
		}
		logs = append(logs, row)
	}
	missing := [][]any{{"Tanggal", "Hari", "Jam", "Kelas", "Mapel"}}
	for _, m := range v.Missing {
		missing = append(missing, []any{m.Day, weekdays[m.Weekday], clock(m.Start) + "–" + clock(m.End), m.ClassName, m.Subject})
	}
	first, _ := time.Parse("2006-01", v.Month)
	label := fmt.Sprintf("%s %d", months[first.Month()-1], first.Year())
	signature := [][]any{{"Jurnal Mengajar " + label, nil, nil, nil}, {}, {"Mengetahui,", nil, nil, "Guru,"}, {"Kepala Sekolah"}, {}, {}, {},
		{"(..............................)", nil, nil, "(..............................)"}}
	body, err := xlsx.Write([]xlsx.Sheet{
		{Name: "Jurnal", Rows: logs, Widths: []float64{5, 12, 9, 13, 10, 18, 16, 24, 30, 40, 40, 7, 7, 7, 7}},
		{Name: "Belum dicatat", Rows: missing, Widths: []float64{12, 9, 13, 10, 18}},
		{Name: "Tanda tangan", Rows: signature, Widths: []float64{24, 4, 4, 24}, Plain: true},
	})
	if err != nil {
		return nil, err
	}
	return httpx.Attachment("Jurnal_"+label+".xlsx", xlsx.Type, body), nil
}

func (s *Service) registerJournal() {
	type SessionPath struct {
		ID  string `path:"id" format:"uuid"`
		Day string `path:"day" format:"date"`
	}
	huma.Register(s.api, s.reading("getSession", "/schedule/slots/{id}/sessions/{day}", "Jurnal dan absensi untuk satu jam mengajar"),
		func(ctx context.Context, in *SessionPath) (*httpx.Out[Session], error) {
			var v Session
			err := s.snapshot(ctx, func(tx pgx.Tx, me accounts.Account) (err error) {
				v, err = readSession(ctx, tx, me, in.ID, in.Day)
				return err
			})
			return httpx.OK(v), err
		})

	type sessionInput struct {
		SessionPath
		Body struct {
			Log        LogBody    `json:"log"`
			Attendance *SheetBody `json:"attendance,omitempty"`
		}
	}
	huma.Register(s.api, s.writing("saveSession", http.MethodPut, "/schedule/slots/{id}/sessions/{day}", "Simpan jurnal dan absensi sekaligus"),
		func(ctx context.Context, in *sessionInput) (*httpx.Out[Session], error) {
			b := in.Body.Log
			if err := b.clean(); err != nil {
				return nil, err
			}
			var v Session
			err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				old, err := readSession(ctx, tx, me, in.ID, in.Day)
				if err != nil {
					return err
				}
				weekday := old.Slot.Weekday
				if old.Log != nil {
					weekday = old.Log.Weekday
				}
				if err := checkWeekday(b.Status, in.Day, weekday); err != nil {
					return err
				}
				var before Links
				if old.Log != nil {
					before = old.Log.Links
				}
				if err := b.Links.check(ctx, tx, me.ID, before); err != nil {
					return err
				}
				if b.Version == 0 {
					l := old.Slot
					err = updated(ctx, tx, `insert into teaching_logs (account_id, slot_id, classroom_id, day, class_name, subject, weekday, start_minute, end_minute, status, reason, topic, implementation, reflection, share_reflection, material_id, worksheet_id, exam_id)
						values ($1, $2, $3, $4::date, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) on conflict (slot_id, day) do nothing`,
						me.ID, l.ID, l.ClassroomID, in.Day, l.ClassName, l.Subject, l.Weekday, l.Start, l.End, b.Status, b.Reason, b.Topic, b.Implementation, b.Reflection, b.ShareReflection, b.MaterialID, b.WorksheetID, b.ExamID)
				} else if old.Log == nil {
					err = httpx.ErrVersion
				} else {
					err = updateLog(ctx, tx, old.Log.ID, b)
				}
				if err != nil {
					return err
				}
				if a := in.Body.Attendance; a != nil {
					if old.Classroom == nil {
						return errNoClassroom
					}
					if err := writeSheet(ctx, tx, old.Classroom.ID, in.Day, a.Version, a.Marks); err != nil {
						return err
					}
				}
				v, err = readSession(ctx, tx, me, in.ID, in.Day)
				return err
			})
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.reading("getJournal", "/journal", "Jurnal mengajar satu bulan"),
		func(ctx context.Context, in *JournalFilter) (*httpx.Out[Journal], error) {
			var v Journal
			err := s.snapshot(ctx, func(tx pgx.Tx, me accounts.Account) (err error) {
				v, err = journal(ctx, tx, me, *in)
				return err
			})
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.reading("exportJournal", "/journal/export", "Excel jurnal mengajar satu bulan"),
		func(ctx context.Context, in *JournalFilter) (*httpx.File, error) {
			var file *httpx.File
			err := s.snapshot(ctx, func(tx pgx.Tx, me accounts.Account) error {
				v, err := journal(ctx, tx, me, *in)
				if err != nil {
					return err
				}
				file, err = v.workbook()
				return err
			})
			return file, err
		})

	type LogPath struct {
		ID string `path:"id" format:"uuid"`
	}
	type logUpdateInput struct {
		LogPath
		Body LogBody
	}
	huma.Register(s.api, s.writing("updateTeachingLog", http.MethodPut, "/journal/{id}", "Ubah jurnal yang sudah ada"),
		func(ctx context.Context, in *logUpdateInput) (*httpx.Out[TeachingLog], error) {
			b := in.Body
			if err := b.clean(); err != nil {
				return nil, err
			}
			var v *TeachingLog
			err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) (err error) {
				if v, err = oneLog(ctx, tx, `and l.id = $2`, me.ID, in.ID); err != nil {
					return err
				}
				if v == nil {
					return errLog
				}
				if err := checkWeekday(b.Status, v.Day, v.Weekday); err != nil {
					return err
				}
				if err := b.Links.check(ctx, tx, me.ID, v.Links); err != nil {
					return err
				}
				if err := updateLog(ctx, tx, in.ID, b); err != nil {
					return err
				}
				v, err = oneLog(ctx, tx, `and l.id = $2`, me.ID, in.ID)
				return err
			})
			if err != nil {
				return nil, err
			}
			return httpx.OK(*v), nil
		})

	type logDeleteInput struct {
		LogPath
		Version int `query:"version" required:"true"`
	}
	huma.Register(s.api, s.writing("deleteTeachingLog", http.MethodDelete, "/journal/{id}", "Hapus jurnal. Absensinya tetap ada"),
		func(ctx context.Context, in *logDeleteInput) (*struct{}, error) {
			return nil, s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				old, err := oneLog(ctx, tx, `and l.id = $2`, me.ID, in.ID)
				if err != nil {
					return err
				}
				if old == nil {
					return errLog
				}
				return updated(ctx, tx, `delete from teaching_logs where id = $1 and version = $2`, in.ID, in.Version)
			})
		})
}

func updateLog(ctx context.Context, tx pgx.Tx, id string, b LogBody) error {
	return updated(ctx, tx, `update teaching_logs set version = version + 1, status = $3, reason = $4, topic = $5, implementation = $6, reflection = $7, share_reflection = $8,
		material_id = $9, worksheet_id = $10, exam_id = $11
		where id = $1 and version = $2`, id, b.Version, b.Status, b.Reason, b.Topic, b.Implementation, b.Reflection, b.ShareReflection, b.MaterialID, b.WorksheetID, b.ExamID)
}
