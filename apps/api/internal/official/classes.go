// Package official owns the records a school keeps itself: classes, rosters, timetable, attendance, grades and journals.
package official

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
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
	s.registerClasses()
	s.registerTimetable()
	s.registerAttendance()
	s.registerRecords()
	s.registerArchive()
}

const (
	accessFull       = "full"
	accessAttendance = "attendance"
)

var (
	errClass     = httpx.Fail(http.StatusNotFound, "CLASS_NOT_FOUND", "Kelas resmi tidak ditemukan.")
	errStudent   = httpx.Fail(http.StatusNotFound, "STUDENT_NOT_FOUND", "Siswa tidak ditemukan.")
	errTeacher   = httpx.FailField("homeroomId", "Pilih guru aktif dari sekolah ini.")
	errClassName = httpx.FailField("name", "Nama kelas ini sudah dipakai pada tahun ajaran yang sama.")
	errRoll      = httpx.FailField("rollNumber", "Nomor absen sudah dipakai.")

	teachers = schools.Rule{Roles: []string{schools.Teacher}}
)

type OfficialClass struct {
	ID           string  `json:"id" format:"uuid"`
	Name         string  `json:"name"`
	AcademicYear int     `json:"academicYear"`
	Version      int     `json:"version"`
	HomeroomID   *string `json:"homeroomId,omitempty" format:"uuid"`
	HomeroomName *string `json:"homeroomName,omitempty"`
	Students     int     `json:"students" doc:"Siswa aktif"`
	Access       string  `json:"access" enum:"full,attendance" doc:"Guru yang hanya punya jadwal mendapat akses presensi"`
}

// classSQL lists the classes a member may open. A homeroom link only counts while that teacher is still active.
const classSQL = `select id, name, academic_year, version, homeroom_id, homeroom_name, students, case when is_full then 'full' else 'attendance' end from (
	select c.id, c.name, c.academic_year, c.version, h.id as homeroom_id, a.name as homeroom_name,
		(select count(*) from official_students st where st.class_id = c.id and st.active) as students,
		$2 <> 'TEACHER' or coalesce(h.id = $3, false) as is_full,
		exists (select 1 from lessons l join timetables t on t.id = l.timetable_id join schools s on s.id = t.school_id
			where l.class_id = c.id and l.teacher_id = $3 and l.published and t.academic_year = s.academic_year and t.semester = s.semester) as has_lesson
	from official_classes c
	left join memberships h on h.id = c.homeroom_id and h.ended_at is null and h.role = 'TEACHER'
	left join accounts a on a.id = h.account_id
	where c.school_id = $1) c where (is_full or has_lesson) `

func (s *Service) classes(ctx context.Context, q db.Q, m schools.Member) ([]OfficialClass, error) {
	rows, err := q.Query(ctx, classSQL+`order by academic_year desc, name, id`, m.SchoolID, m.Role, m.ID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[OfficialClass])
}

func findClass(ctx context.Context, q db.Q, m schools.Member, id string) (OfficialClass, error) {
	rows, err := q.Query(ctx, classSQL+`and id = $4`, m.SchoolID, m.Role, m.ID, id)
	if err != nil {
		return OfficialClass{}, err
	}
	c, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[OfficialClass])
	if errors.Is(err, pgx.ErrNoRows) {
		return c, errClass
	}
	return c, err
}

// fullClass also refuses teachers who only hold a lesson, so grades and journals stay with the assigned teacher.
func fullClass(ctx context.Context, q db.Q, m schools.Member, id string) (OfficialClass, error) {
	c, err := findClass(ctx, q, m, id)
	if err == nil && c.Access != accessFull {
		return c, httpx.ErrForbidden
	}
	return c, err
}

type OfficialStudent struct {
	ID         string `json:"id" format:"uuid"`
	Name       string `json:"name"`
	RollNumber int    `json:"rollNumber"`
	Active     bool   `json:"active"`
}

func students(ctx context.Context, q db.Q, classID string) ([]OfficialStudent, error) {
	rows, err := q.Query(ctx, `select id, name, roll_number, active from official_students where class_id = $1 order by roll_number`, classID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[OfficialStudent])
}

type officialClassList struct {
	Items []OfficialClass `json:"items"`
}

type OfficialClassDetail struct {
	OfficialClass
	Roster         []OfficialStudent `json:"roster"`
	AttendanceDays []string          `json:"attendanceDays" doc:"Tanggal yang sudah punya presensi, terbaru dulu. Kosong untuk akses presensi saja"`
}

func attendanceDays(ctx context.Context, q db.Q, classID string) ([]string, error) {
	rows, err := q.Query(ctx, `select to_char(day, 'YYYY-MM-DD') from official_attendance where class_id = $1 group by day order by day desc`, classID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

func clean(field, value string) (string, error) {
	value = strings.Join(strings.Fields(value), " ")
	if value == "" {
		return "", httpx.FailField(field, "Wajib diisi")
	}
	return value, nil
}

func classUnique(err error) error {
	switch {
	case db.IsUnique(err, "official_classes_name"):
		return errClassName
	case db.IsUnique(err, "official_students_roll"):
		return errRoll
	}
	return err
}

func (s *Service) detail(ctx context.Context, q db.Q, m schools.Member, id string) (*httpx.Out[OfficialClassDetail], error) {
	c, err := findClass(ctx, q, m, id)
	if err != nil {
		return nil, err
	}
	roster, err := students(ctx, q, id)
	if err != nil {
		return nil, err
	}
	days := []string{}
	if c.Access == accessFull {
		if days, err = attendanceDays(ctx, q, id); err != nil {
			return nil, err
		}
	}
	return httpx.OK(OfficialClassDetail{OfficialClass: c, Roster: roster, AttendanceDays: days}), nil
}

// ClassPath is exported because Huma skips embedded structs with unexported names.
type ClassPath struct {
	ID string `path:"id" format:"uuid"`
}

func (s *Service) registerClasses() {
	huma.Register(s.api, s.sch.Op("listOfficialClasses", http.MethodGet, "/school/classes", "Kelas resmi yang boleh dibuka", schools.Members),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[officialClassList], error) {
			items, err := s.classes(ctx, s.pool, schools.From(ctx))
			if err != nil {
				return nil, err
			}
			return httpx.OK(officialClassList{Items: items}), nil
		})

	type classCreateInput struct {
		Body struct {
			Name       string `json:"name" minLength:"1" maxLength:"60"`
			HomeroomID string `json:"homeroomId,omitempty" doc:"Keanggotaan guru kelas"`
		}
	}
	huma.Register(s.api, s.sch.Op("createOfficialClass", http.MethodPost, "/school/classes", "Buat kelas resmi pada tahun ajaran aktif", schools.Admins),
		func(ctx context.Context, in *classCreateInput) (out *httpx.Out[OfficialClassDetail], err error) {
			name, err := clean("name", in.Body.Name)
			if err != nil {
				return nil, err
			}
			err = s.sch.Change(ctx, schools.Admins, func(tx pgx.Tx, m schools.Member) error {
				if err := checkTeacher(ctx, tx, m, in.Body.HomeroomID); err != nil {
					return err
				}
				var id string
				if err := tx.QueryRow(ctx, `insert into official_classes (school_id, academic_year, name, homeroom_id)
					select id, academic_year, $2, nullif($3, '')::uuid from schools where id = $1 returning id`, m.SchoolID, name, in.Body.HomeroomID).Scan(&id); err != nil {
					return err
				}
				if err := schools.Log(ctx, tx, m, "class.created", &id); err != nil {
					return err
				}
				out, err = s.detail(ctx, tx, m, id)
				return err
			})
			return out, classUnique(err)
		})

	huma.Register(s.api, s.sch.Op("getOfficialClass", http.MethodGet, "/school/classes/{id}", "Kelas resmi dan daftar siswanya", schools.Members),
		func(ctx context.Context, in *ClassPath) (*httpx.Out[OfficialClassDetail], error) {
			return s.detail(ctx, s.pool, schools.From(ctx), in.ID)
		})

	type classUpdateInput struct {
		ClassPath
		Body struct {
			Name       string `json:"name" minLength:"1" maxLength:"60"`
			HomeroomID string `json:"homeroomId,omitempty"`
			Version    int    `json:"version"`
		}
	}
	huma.Register(s.api, s.sch.Op("updateOfficialClass", http.MethodPut, "/school/classes/{id}", "Ubah nama dan guru kelas", schools.Admins),
		func(ctx context.Context, in *classUpdateInput) (out *httpx.Out[OfficialClassDetail], err error) {
			name, err := clean("name", in.Body.Name)
			if err != nil {
				return nil, err
			}
			err = s.sch.Change(ctx, schools.Admins, func(tx pgx.Tx, m schools.Member) error {
				c, err := findClass(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				if c.Version != in.Body.Version {
					return httpx.ErrVersion
				}
				if err := checkTeacher(ctx, tx, m, in.Body.HomeroomID); err != nil {
					return err
				}
				if _, err := tx.Exec(ctx, `update official_classes set name = $2, homeroom_id = nullif($3, '')::uuid, version = version + 1 where id = $1`, c.ID, name, in.Body.HomeroomID); err != nil {
					return err
				}
				// A session opened by the previous teacher must not outlive the assignment.
				if _, err := tx.Exec(ctx, `delete from attendance_sessions where class_id = $1`, c.ID); err != nil {
					return err
				}
				if err := schools.Log(ctx, tx, m, "class.updated", &c.ID); err != nil {
					return err
				}
				out, err = s.detail(ctx, tx, m, c.ID)
				return err
			})
			return out, classUnique(err)
		})

	type NewStudent struct {
		Name       string `json:"name" minLength:"1" maxLength:"80"`
		RollNumber int    `json:"rollNumber" minimum:"1" maximum:"999"`
	}
	type studentsCreateInput struct {
		ClassPath
		Body struct {
			Students []NewStudent `json:"students" minItems:"1" maxItems:"200"`
		}
	}
	huma.Register(s.api, s.sch.Op("addOfficialStudents", http.MethodPost, "/school/classes/{id}/students", "Tambah siswa ke kelas resmi", schools.Admins),
		func(ctx context.Context, in *studentsCreateInput) (out *httpx.Out[OfficialClassDetail], err error) {
			err = s.sch.Change(ctx, schools.Admins, func(tx pgx.Tx, m schools.Member) error {
				c, err := findClass(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				for _, st := range in.Body.Students {
					name, err := clean("name", st.Name)
					if err != nil {
						return err
					}
					if _, err := tx.Exec(ctx, `insert into official_students (class_id, name, roll_number) values ($1, $2, $3)`, c.ID, name, st.RollNumber); err != nil {
						return err
					}
				}
				if err := schools.Log(ctx, tx, m, "class.students_added", &c.ID); err != nil {
					return err
				}
				out, err = s.detail(ctx, tx, m, c.ID)
				return err
			})
			return out, classUnique(err)
		})

	type studentUpdateInput struct {
		ClassPath
		StudentID string `path:"studentId" format:"uuid"`
		Body      struct {
			Name       string `json:"name" minLength:"1" maxLength:"80"`
			RollNumber int    `json:"rollNumber" minimum:"1" maximum:"999"`
			Active     bool   `json:"active"`
		}
	}
	huma.Register(s.api, s.sch.Op("updateOfficialStudent", http.MethodPut, "/school/classes/{id}/students/{studentId}", "Ubah data siswa atau nonaktifkan", schools.Admins),
		func(ctx context.Context, in *studentUpdateInput) (out *httpx.Out[OfficialClassDetail], err error) {
			name, err := clean("name", in.Body.Name)
			if err != nil {
				return nil, err
			}
			err = s.sch.Change(ctx, schools.Admins, func(tx pgx.Tx, m schools.Member) error {
				c, err := findClass(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				tag, err := tx.Exec(ctx, `update official_students set name = $3, roll_number = $4, active = $5 where id = $2 and class_id = $1`,
					c.ID, in.StudentID, name, in.Body.RollNumber, in.Body.Active)
				if err != nil {
					return err
				}
				if tag.RowsAffected() == 0 {
					return errStudent
				}
				if err := schools.Log(ctx, tx, m, "class.student_updated", &in.StudentID); err != nil {
					return err
				}
				out, err = s.detail(ctx, tx, m, c.ID)
				return err
			})
			return out, classUnique(err)
		})

	s.registerCards()
}

// checkTeacher accepts an empty ID, which leaves the class without a homeroom teacher.
func checkTeacher(ctx context.Context, tx pgx.Tx, m schools.Member, id string) error {
	if id == "" {
		return nil
	}
	var ok bool
	err := tx.QueryRow(ctx, `select exists (select 1 from memberships where id::text = $1 and school_id = $2 and role = 'TEACHER' and ended_at is null)`, id, m.SchoolID).Scan(&ok)
	if err == nil && !ok {
		return errTeacher
	}
	return err
}
