package official

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
	"github.com/tacybanana/imajilearn/apps/api/internal/secret"
)

const sessionLifetime = 5 * time.Minute

var (
	errNotLive   = httpx.Fail(http.StatusForbidden, "LESSON_NOT_ACTIVE", "Pindai kartu dan QR hanya terbuka saat jam pelajaranmu di kelas ini.")
	errSession   = httpx.Fail(http.StatusGone, "ATTENDANCE_SESSION_CLOSED", "Sesi presensi sudah berakhir. Minta guru menampilkan QR baru.")
	errCard      = httpx.Fail(http.StatusNotFound, "ATTENDANCE_CODE_UNKNOWN", "Kode tidak cocok dengan siswa aktif di kelas ini.")
	errYear      = httpx.FailField("day", "Tanggal harus berada dalam tahun ajaran kelas.")
	errOnlyToday = httpx.Fail(http.StatusForbidden, "ATTENDANCE_TODAY_ONLY", "Akses dari jadwal hanya untuk presensi hari ini.")
	errMarkMoved = httpx.Fail(http.StatusConflict, "VERSION_CONFLICT", "Status salah satu siswa baru saja diubah orang lain. Muat ulang sebelum menyimpan.")
	errNotRoster = httpx.FailField("entries", "Ada siswa yang tidak aktif atau berasal dari kelas lain.")
)

type AttendanceMark struct {
	StudentID  string    `json:"studentId" format:"uuid"`
	Status     string    `json:"status" enum:"H,S,I,A"`
	Source     string    `json:"source" enum:"manual,card,qr"`
	RecordedBy string    `json:"recordedBy"`
	RecordedAt time.Time `json:"recordedAt"`
}

type LiveLesson struct {
	Subject string    `json:"subject"`
	Start   int       `json:"start"`
	End     int       `json:"end"`
	EndsAt  time.Time `json:"endsAt"`

	id      string
	version int
}

type AttendanceDay struct {
	Class    OfficialClass     `json:"class"`
	Timezone string            `json:"timezone"`
	Day      string            `json:"day" format:"date"`
	Today    string            `json:"today" format:"date"`
	Roster   []OfficialStudent `json:"roster"`
	Marks    []AttendanceMark  `json:"marks"`
	Live     *LiveLesson       `json:"live,omitempty" doc:"Pelajaran yang sedang berlangsung"`
}

// liveLesson finds the lesson the member is teaching this class right now, on the school's clock.
func liveLesson(ctx context.Context, q db.Q, m schools.Member, classID string) (*LiveLesson, error) {
	var l LiveLesson
	err := q.QueryRow(ctx, `select l.id, t.published_version, l.subject, l.start_minute, l.end_minute,
			(k.at::date + make_interval(mins => l.end_minute)) at time zone s.timezone
		from schools s cross join lateral (select now() at time zone s.timezone as at) k
		join timetables t on t.school_id = s.id and t.academic_year = s.academic_year and t.semester = s.semester
		join lessons l on l.timetable_id = t.id and l.published
		where s.id = $1 and l.class_id = $2 and l.teacher_id = $3
			and s.academic_year = academic_year_of(k.at::date) and s.semester = semester_of(k.at::date)
			and l.weekday = extract(dow from k.at)
			and k.at::time >= make_time(l.start_minute / 60, l.start_minute % 60, 0) and k.at::time < make_time(l.end_minute / 60, l.end_minute % 60, 0)
			and not exists (select 1 from timetable_days_off d where d.timetable_id = t.id and d.published and d.day = k.at::date)`,
		m.SchoolID, classID, m.ID).Scan(&l.id, &l.version, &l.Subject, &l.Start, &l.End, &l.EndsAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return &l, err
}

func requireLive(ctx context.Context, q db.Q, m schools.Member, classID string) (*LiveLesson, error) {
	l, err := liveLesson(ctx, q, m, classID)
	if err == nil && l == nil {
		return nil, errNotLive
	}
	return l, err
}

func today(ctx context.Context, q db.Q, m schools.Member) (day string, err error) {
	err = q.QueryRow(ctx, `select to_char(now() at time zone $1, 'YYYY-MM-DD')`, m.Timezone).Scan(&day)
	return day, err
}

func checkDay(ctx context.Context, q db.Q, c OfficialClass, day string) error {
	var ok bool
	err := q.QueryRow(ctx, `select academic_year_of($1::date) = $2`, day, c.AcademicYear).Scan(&ok)
	if err == nil && !ok {
		return errYear
	}
	return err
}

func readDay(ctx context.Context, q db.Q, m schools.Member, classID, day string) (*httpx.Out[AttendanceDay], error) {
	c, err := findClass(ctx, q, m, classID)
	if err != nil {
		return nil, err
	}
	v := AttendanceDay{Class: c, Timezone: m.Timezone, Day: day}
	if v.Today, err = today(ctx, q, m); err != nil {
		return nil, err
	}
	if v.Day == "" {
		v.Day = v.Today
	}
	if c.Access == accessAttendance && v.Day != v.Today {
		return nil, errOnlyToday
	}
	if v.Roster, err = students(ctx, q, classID); err != nil {
		return nil, err
	}
	rows, err := q.Query(ctx, `select r.student_id, r.status, r.source, a.name, r.recorded_at from official_attendance r
		join memberships m on m.id = r.recorded_by join accounts a on a.id = m.account_id where r.class_id = $1 and r.day = $2::date`, classID, v.Day)
	if err != nil {
		return nil, err
	}
	if v.Marks, err = pgx.CollectRows(rows, pgx.RowToStructByPos[AttendanceMark]); err != nil {
		return nil, err
	}
	if m.Role == schools.Teacher {
		v.Live, err = liveLesson(ctx, q, m, classID)
	}
	return httpx.OK(v), err
}

type scanResult struct {
	Name   string `json:"name"`
	Status string `json:"status" enum:"present,already_present,manual_kept"`
}

// markPresent never replaces an existing status, so a scan cannot erase Sakit, Izin or Alpa.
func markPresent(ctx context.Context, tx pgx.Tx, m schools.Member, classID, codeColumn, code, source string) (r scanResult, err error) {
	var id string
	err = tx.QueryRow(ctx, `select id, name from official_students where class_id = $1 and active and `+codeColumn+` = $2`, classID, normalizeCode(code)).Scan(&id, &r.Name)
	if errors.Is(err, pgx.ErrNoRows) {
		return r, errCard
	}
	if err != nil {
		return r, err
	}
	tag, err := tx.Exec(ctx, `insert into official_attendance (class_id, day, student_id, status, source, recorded_by)
		values ($1, (now() at time zone $2)::date, $3, 'H', $4, $5) on conflict do nothing`, classID, m.Timezone, id, source, m.ID)
	if err != nil {
		return r, err
	}
	if tag.RowsAffected() == 1 {
		r.Status = "present"
		return r, schools.Log(ctx, tx, m, "attendance.scanned", &id)
	}
	err = tx.QueryRow(ctx, `select case status when 'H' then 'already_present' else 'manual_kept' end from official_attendance
		where class_id = $1 and day = (now() at time zone $2)::date and student_id = $3`, classID, m.Timezone, id).Scan(&r.Status)
	return r, err
}

func (s *Service) registerAttendance() {
	type dayInput struct {
		ClassPath
		Day string `query:"day" format:"date" doc:"Kosong untuk hari ini menurut zona sekolah"`
	}
	huma.Register(s.api, s.sch.Op("getAttendance", http.MethodGet, "/school/classes/{id}/attendance", "Presensi kelas pada satu tanggal", schools.Members),
		func(ctx context.Context, in *dayInput) (*httpx.Out[AttendanceDay], error) {
			return readDay(ctx, s.pool, schools.From(ctx), in.ID, in.Day)
		})

	type AttendanceChange struct {
		StudentID string `json:"studentId" format:"uuid"`
		Previous  string `json:"previous" enum:",H,S,I,A" doc:"Status yang dilihat guru sebelum mengubah"`
		Status    string `json:"status" enum:",H,S,I,A" doc:"Kosong untuk menghapus status"`
	}
	type attendanceInput struct {
		ClassPath
		Day  string `path:"day" format:"date"`
		Body struct {
			Entries []AttendanceChange `json:"entries" minItems:"1" maxItems:"999" doc:"Hanya siswa yang berubah"`
		}
	}
	huma.Register(s.api, s.sch.Op("saveAttendance", http.MethodPut, "/school/classes/{id}/attendance/{day}", "Isi presensi manual", teachers),
		func(ctx context.Context, in *attendanceInput) (out *httpx.Out[AttendanceDay], err error) {
			err = s.sch.Change(ctx, teachers, func(tx pgx.Tx, m schools.Member) error {
				c, err := findClass(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				if c.Access == accessAttendance {
					if now, err := today(ctx, tx, m); err != nil {
						return err
					} else if now != in.Day {
						return errOnlyToday
					}
				}
				if err := checkDay(ctx, tx, c, in.Day); err != nil {
					return err
				}
				for _, e := range in.Body.Entries {
					var active bool
					var current string
					err := tx.QueryRow(ctx, `select st.active, coalesce(r.status, '') from official_students st
						left join official_attendance r on r.student_id = st.id and r.class_id = st.class_id and r.day = $3::date
						where st.class_id = $1 and st.id = $2`, c.ID, e.StudentID, in.Day).Scan(&active, &current)
					if errors.Is(err, pgx.ErrNoRows) || err == nil && !active {
						return errNotRoster
					}
					if err != nil {
						return err
					}
					if current == e.Status {
						continue
					}
					if current != e.Previous {
						return errMarkMoved
					}
					if e.Status == "" {
						_, err = tx.Exec(ctx, `delete from official_attendance where class_id = $1 and day = $2::date and student_id = $3`, c.ID, in.Day, e.StudentID)
					} else {
						_, err = tx.Exec(ctx, `insert into official_attendance (class_id, day, student_id, status, source, recorded_by) values ($1, $2::date, $3, $4, 'manual', $5)
							on conflict (class_id, day, student_id) do update set status = excluded.status, source = 'manual', recorded_by = excluded.recorded_by, recorded_at = now()`,
							c.ID, in.Day, e.StudentID, e.Status, m.ID)
					}
					if err != nil {
						return err
					}
				}
				if err := schools.Log(ctx, tx, m, "attendance.saved", &c.ID); err != nil {
					return err
				}
				out, err = readDay(ctx, tx, m, c.ID, in.Day)
				return err
			})
			return out, err
		})

	type scanInput struct {
		ClassPath
		Body struct {
			Card string `json:"card" minLength:"8" maxLength:"100"`
		}
	}
	huma.Register(s.api, s.sch.Op("scanAttendanceCard", http.MethodPost, "/school/classes/{id}/attendance/scans", "Catat Hadir dari kartu siswa saat pelajaran berlangsung", teachers),
		func(ctx context.Context, in *scanInput) (*httpx.Out[scanResult], error) {
			var r scanResult
			err := s.sch.Share(ctx, teachers, func(tx pgx.Tx, m schools.Member) error {
				if _, err := findClass(ctx, tx, m, in.ID); err != nil {
					return err
				}
				if _, err := requireLive(ctx, tx, m, in.ID); err != nil {
					return err
				}
				var err error
				r, err = markPresent(ctx, tx, m, in.ID, "card_code", in.Body.Card, "card")
				return err
			})
			if err != nil {
				return nil, err
			}
			return httpx.OK(r), nil
		})

	type attendanceSession struct {
		Token     string    `json:"token"`
		ExpiresAt time.Time `json:"expiresAt"`
	}
	huma.Register(s.api, s.sch.Op("openAttendanceSession", http.MethodPost, "/school/classes/{id}/attendance/session", "Buka QR sesi. QR sebelumnya langsung gugur", teachers),
		func(ctx context.Context, in *ClassPath) (*httpx.Out[attendanceSession], error) {
			v := attendanceSession{Token: secret.New()}
			err := s.sch.Share(ctx, teachers, func(tx pgx.Tx, m schools.Member) error {
				if _, err := findClass(ctx, tx, m, in.ID); err != nil {
					return err
				}
				l, err := requireLive(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				return tx.QueryRow(ctx, `insert into attendance_sessions (class_id, teacher_id, token_hash, timetable_version, lesson_id, expires_at)
					values ($1, $2, $3, $4, $5, least(now() + $6::interval, $7))
					on conflict (class_id) do update set teacher_id = excluded.teacher_id, token_hash = excluded.token_hash,
						timetable_version = excluded.timetable_version, lesson_id = excluded.lesson_id, expires_at = excluded.expires_at
					returning expires_at`, in.ID, m.ID, secret.Hash(v.Token), l.version, l.id, sessionLifetime, l.EndsAt).Scan(&v.ExpiresAt)
			})
			if err != nil {
				return nil, err
			}
			return httpx.OK(v), nil
		})

	huma.Register(s.api, s.sch.Op("closeAttendanceSession", http.MethodDelete, "/school/classes/{id}/attendance/session", "Tutup QR sesi", teachers),
		func(ctx context.Context, in *ClassPath) (*struct{}, error) {
			_, err := s.pool.Exec(ctx, `delete from attendance_sessions where class_id = $1 and teacher_id = $2`, in.ID, schools.From(ctx).ID)
			return nil, err
		})

	type claimAttendanceInput struct {
		Body struct {
			Session string `json:"session" minLength:"20" maxLength:"100"`
			Pass    string `json:"pass" minLength:"8" maxLength:"100" doc:"Kode pribadi pada kartu siswa"`
		}
	}
	type claimed struct {
		Status string `json:"status" enum:"present,already_present,manual_kept"`
	}
	huma.Register(s.api, httpx.Op("claimAttendance", http.MethodPost, "/attendance/claims", "Siswa mencatat Hadir lewat QR sesi", httpx.Public),
		func(ctx context.Context, in *claimAttendanceInput) (*httpx.Out[claimed], error) {
			// A whole school may share one address, so the limit only stops automated guessing.
			if err := httpx.Limit(ctx, s.pool, "attendance-claim", httpx.ClientFrom(ctx).IP, 1200, time.Minute); err != nil {
				return nil, err
			}
			var v claimed
			hash := secret.Hash(in.Body.Session)
			err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
				read := func() (classID, schoolID, teacherID, lessonID string, version int, err error) {
					err = tx.QueryRow(ctx, `select a.class_id, c.school_id, a.teacher_id, a.lesson_id, a.timetable_version from attendance_sessions a
						join official_classes c on c.id = a.class_id where a.token_hash = $1 and a.expires_at > now()`, hash).Scan(&classID, &schoolID, &teacherID, &lessonID, &version)
					if errors.Is(err, pgx.ErrNoRows) {
						err = errSession
					}
					return classID, schoolID, teacherID, lessonID, version, err
				}
				_, schoolID, _, _, _, err := read()
				if err != nil {
					return err
				}
				if err := schools.LockShared(ctx, tx, schoolID); err != nil {
					return err
				}
				classID, _, teacherID, lessonID, version, err := read()
				if err != nil {
					return err
				}
				m, err := schools.Acting(ctx, tx, teacherID, teachers)
				if err != nil {
					return errSession
				}
				l, err := liveLesson(ctx, tx, m, classID)
				if err != nil {
					return err
				}
				if l == nil || l.id != lessonID || l.version != version {
					return errSession
				}
				r, err := markPresent(ctx, tx, m, classID, "pass_code", in.Body.Pass, "qr")
				v.Status = r.Status
				return err
			})
			if err != nil {
				return nil, err
			}
			return httpx.OK(v), nil
		})
}
