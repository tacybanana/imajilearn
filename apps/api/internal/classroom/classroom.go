// Package classroom owns a teacher's personal work: subjects, classes, timetable, attendance, journal, grades and notes.
package classroom

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

const (
	subjectLimit   = 40
	classroomLimit = 12
	studentLimit   = 60
)

type Service struct {
	pool *pgxpool.Pool
	api  huma.API
	acc  *accounts.Service
	bill *billing.Service
}

func New(pool *pgxpool.Pool, api huma.API, acc *accounts.Service, bill *billing.Service) *Service {
	return &Service{pool: pool, api: api, acc: acc, bill: bill}
}

func (s *Service) Register() {
	s.registerSubjects()
	s.registerClassrooms()
	s.registerGradebooks()
	s.registerSchedule()
	s.registerAttendance()
	s.registerJournal()
	s.registerNotes()
}

// reading stays open after a plan ends, so a teacher never loses sight of their own records.
func (s *Service) reading(id, path, summary string) huma.Operation {
	return httpx.Op(id, http.MethodGet, path, summary, s.acc.Require)
}

func (s *Service) writing(id, method, path, summary string) huma.Operation {
	return httpx.Op(id, method, path, summary, s.acc.Require, s.bill.RequireGuru)
}

// change runs the writes of one teacher one after another, so limits, overlaps and versions cannot race.
func (s *Service) change(ctx context.Context, fn func(tx pgx.Tx, me accounts.Account) error) error {
	me := accounts.From(ctx)
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `select 1 from accounts where id = $1 for no key update`, me.ID); err != nil {
			return err
		}
		return fn(tx, me)
	})
}

// snapshot gives several reads one consistent view.
func (s *Service) snapshot(ctx context.Context, fn func(tx pgx.Tx, me accounts.Account) error) error {
	return pgx.BeginTxFunc(ctx, s.pool, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		return fn(tx, accounts.From(ctx))
	})
}

var (
	errSubject      = httpx.Fail(http.StatusNotFound, "SUBJECT_NOT_FOUND", "Mapel tidak ditemukan.")
	errSubjectName  = httpx.FailField("name", "Mapel dengan nama ini sudah ada.")
	errSubjectLimit = httpx.Fail(http.StatusConflict, "SUBJECT_LIMIT", "Maksimal 40 mapel per akun.")
	errSubjectInUse = httpx.Fail(http.StatusConflict, "SUBJECT_IN_USE", "Mapel ini masih dipakai jadwal atau buku nilai.")

	errClassroom      = httpx.Fail(http.StatusNotFound, "CLASSROOM_NOT_FOUND", "Kelas tidak ditemukan.")
	errClassroomName  = httpx.FailField("name", "Nama kelas sudah dipakai di tahun ajaran ini.")
	errClassroomLimit = httpx.Fail(http.StatusConflict, "CLASSROOM_LIMIT", "Maksimal 12 kelas per tahun ajaran.")
	errClassroomInUse = httpx.Fail(http.StatusConflict, "CLASSROOM_IN_USE", "Lepaskan kelas ini dari jadwal terlebih dahulu.")

	errStudent        = httpx.Fail(http.StatusNotFound, "STUDENT_NOT_FOUND", "Siswa tidak ditemukan.")
	errStudentLimit   = httpx.Fail(http.StatusConflict, "STUDENT_LIMIT", "Maksimal 60 siswa per kelas.")
	errStudentRecords = httpx.Fail(http.StatusConflict, "STUDENT_HAS_RECORDS", "Siswa sudah punya nilai, absensi, atau catatan. Isi tanggal keluar, jangan dihapus.")
	errRoll           = httpx.FailField("rollNumber", "No. absen sudah dipakai. Gunakan fitur tukar No. absen.")
	errRollOrder      = httpx.FailField("order", "Pemetaan harus memuat setiap siswa kelas ini satu kali.")

	errFuture = httpx.Fail(http.StatusUnprocessableEntity, "DATE_IN_FUTURE", "Tanggal tidak boleh setelah hari ini.")
	errYear   = httpx.Fail(http.StatusUnprocessableEntity, "DATE_OUTSIDE_YEAR", "Tanggal harus di dalam tahun ajaran kelas ini (1 Juli sampai 30 Juni).")
	errLeft   = httpx.Fail(http.StatusUnprocessableEntity, "STUDENT_LEFT", "Siswa sudah keluar pada tanggal ini.")
)

func line(field, value string) (string, error) {
	value = strings.Join(strings.Fields(value), " ")
	if value == "" {
		return "", httpx.FailField(field, "Wajib diisi")
	}
	return value, nil
}

// Indonesia has no daylight saving, so fixed offsets avoid a time zone database on the host.
var offsets = map[string]time.Duration{"Asia/Jakarta": 7 * time.Hour, "Asia/Makassar": 8 * time.Hour, "Asia/Jayapura": 9 * time.Hour}

func today(me accounts.Account) string {
	return time.Now().UTC().Add(offsets[me.Timezone]).Format(time.DateOnly)
}

// termOf returns the academic year and semester of a day that Huma already validated.
func termOf(day string) (year, semester int) {
	d, _ := time.Parse(time.DateOnly, day)
	if d.Month() >= time.July {
		return d.Year(), 1
	}
	return d.Year() - 1, 2
}

func checkDay(me accounts.Account, c Classroom, day string) error {
	if day > today(me) {
		return errFuture
	}
	if year, _ := termOf(day); year != c.AcademicYear {
		return errYear
	}
	return nil
}

// updated turns an update that matched no row into a version conflict. The caller has already proven ownership.
func updated(ctx context.Context, tx pgx.Tx, sql string, args ...any) error {
	tag, err := tx.Exec(ctx, sql, args...)
	if err == nil && tag.RowsAffected() == 0 {
		return httpx.ErrVersion
	}
	return err
}

type Subject struct {
	ID   string `json:"id" format:"uuid"`
	Name string `json:"name"`
}

type subjectList struct {
	Items []Subject `json:"items"`
}

func subjects(ctx context.Context, q db.Q, me string) ([]Subject, error) {
	rows, err := q.Query(ctx, `select id, name from subjects where account_id = $1 order by lower(name), id`, me)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Subject])
}

func ownSubject(ctx context.Context, q db.Q, me, id string) (v Subject, err error) {
	err = q.QueryRow(ctx, `select id, name from subjects where id = $1 and account_id = $2`, id, me).Scan(&v.ID, &v.Name)
	if errors.Is(err, pgx.ErrNoRows) {
		err = errSubject
	}
	return v, err
}

func createSubject(ctx context.Context, tx pgx.Tx, me, name string) (v Subject, err error) {
	if v.Name, err = line("name", name); err != nil {
		return v, err
	}
	var count int
	if err := tx.QueryRow(ctx, `select count(*) from subjects where account_id = $1`, me).Scan(&count); err != nil {
		return v, err
	}
	if count >= subjectLimit {
		return v, errSubjectLimit
	}
	err = tx.QueryRow(ctx, `insert into subjects (account_id, name) values ($1, $2) returning id`, me, v.Name).Scan(&v.ID)
	if db.IsUnique(err, "subjects_name") {
		err = errSubjectName
	}
	return v, err
}

func (s *Service) registerSubjects() {
	huma.Register(s.api, s.reading("listSubjects", "/subjects", "Mapel milik guru"),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[subjectList], error) {
			items, err := subjects(ctx, s.pool, accounts.From(ctx).ID)
			return httpx.OK(subjectList{Items: items}), err
		})

	type SubjectBody struct {
		Name string `json:"name" minLength:"1" maxLength:"80"`
	}
	type subjectInput struct{ Body SubjectBody }
	huma.Register(s.api, s.writing("createSubject", http.MethodPost, "/subjects", "Tambah mapel"),
		func(ctx context.Context, in *subjectInput) (*httpx.Out[Subject], error) {
			var v Subject
			err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) (err error) {
				v, err = createSubject(ctx, tx, me.ID, in.Body.Name)
				return err
			})
			return httpx.OK(v), err
		})

	type subjectUpdateInput struct {
		ID   string `path:"id" format:"uuid"`
		Body SubjectBody
	}
	huma.Register(s.api, s.writing("renameSubject", http.MethodPut, "/subjects/{id}", "Ganti nama mapel"),
		func(ctx context.Context, in *subjectUpdateInput) (*httpx.Out[Subject], error) {
			var v Subject
			err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) (err error) {
				if v, err = ownSubject(ctx, tx, me.ID, in.ID); err != nil {
					return err
				}
				if v.Name, err = line("name", in.Body.Name); err != nil {
					return err
				}
				_, err = tx.Exec(ctx, `update subjects set name = $2 where id = $1`, v.ID, v.Name)
				if db.IsUnique(err, "subjects_name") {
					err = errSubjectName
				}
				return err
			})
			return httpx.OK(v), err
		})

	type subjectPath struct {
		ID string `path:"id" format:"uuid"`
	}
	huma.Register(s.api, s.writing("deleteSubject", http.MethodDelete, "/subjects/{id}", "Hapus mapel yang belum dipakai"),
		func(ctx context.Context, in *subjectPath) (*struct{}, error) {
			return nil, s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				if _, err := ownSubject(ctx, tx, me.ID, in.ID); err != nil {
					return err
				}
				_, err := tx.Exec(ctx, `delete from subjects where id = $1`, in.ID)
				if db.IsForeignKey(err) {
					err = errSubjectInUse
				}
				return err
			})
		})
}

type Classroom struct {
	ID           string `json:"id" format:"uuid"`
	Name         string `json:"name"`
	Grade        int    `json:"grade" minimum:"1" maximum:"6"`
	AcademicYear int    `json:"academicYear"`
	Version      int    `json:"version"`
	StudentCount int    `json:"studentCount"`
}

type Student struct {
	ID         string  `json:"id" format:"uuid"`
	RollNumber int     `json:"rollNumber"`
	Name       string  `json:"name"`
	NISN       *string `json:"nisn"`
	LeftOn     *string `json:"leftOn" format:"date" doc:"Mulai tanggal ini siswa tidak aktif"`
}

func (st Student) activeOn(day string) bool { return st.LeftOn == nil || *st.LeftOn > day }

type classroomList struct {
	Items []Classroom `json:"items"`
}

type ClassroomDetail struct {
	Classroom
	Students []Student `json:"students"`
}

const classroomSQL = `select c.id, c.name, c.grade, c.academic_year, c.version, (select count(*) from students s where s.classroom_id = c.id)
	from classrooms c where c.account_id = $1 `

func classrooms(ctx context.Context, q db.Q, me string) ([]Classroom, error) {
	rows, err := q.Query(ctx, classroomSQL+`order by c.academic_year desc, lower(c.name), c.id`, me)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Classroom])
}

func own(ctx context.Context, q db.Q, me, id string) (Classroom, error) {
	rows, err := q.Query(ctx, classroomSQL+`and c.id = $2`, me, id)
	if err != nil {
		return Classroom{}, err
	}
	c, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Classroom])
	if errors.Is(err, pgx.ErrNoRows) {
		err = errClassroom
	}
	return c, err
}

func roster(ctx context.Context, q db.Q, classroomID string) ([]Student, error) {
	rows, err := q.Query(ctx, `select id, roll_number, name, nisn, to_char(left_on, 'YYYY-MM-DD') from students where classroom_id = $1 order by roll_number`, classroomID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Student])
}

func detail(ctx context.Context, q db.Q, me, id string) (v ClassroomDetail, err error) {
	if v.Classroom, err = own(ctx, q, me, id); err != nil {
		return v, err
	}
	v.Students, err = roster(ctx, q, id)
	return v, err
}

// changeClassroom checks the version once for the class and its roster, then returns the new state.
func (s *Service) changeClassroom(ctx context.Context, id string, version int, fn func(tx pgx.Tx, c Classroom) error) (*httpx.Out[ClassroomDetail], error) {
	var v ClassroomDetail
	err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
		c, err := own(ctx, tx, me.ID, id)
		if err != nil {
			return err
		}
		if err := updated(ctx, tx, `update classrooms set version = version + 1 where id = $1 and version = $2`, id, version); err != nil {
			return err
		}
		if err := fn(tx, c); err != nil {
			return err
		}
		v, err = detail(ctx, tx, me.ID, id)
		return err
	})
	switch {
	case db.IsUnique(err, "classrooms_name"):
		err = errClassroomName
	case db.IsUnique(err, "students_roll"):
		err = errRoll
	}
	return httpx.OK(v), err
}

// ClassroomPath is exported because Huma skips embedded structs with unexported names.
type ClassroomPath struct {
	ID string `path:"id" format:"uuid"`
}

type StudentBody struct {
	Name       string  `json:"name" minLength:"1" maxLength:"80"`
	RollNumber int     `json:"rollNumber" minimum:"1" maximum:"60"`
	NISN       *string `json:"nisn" pattern:"^[0-9]{10}$" patternDescription:"10 angka"`
}

func (s *Service) registerClassrooms() {
	huma.Register(s.api, s.reading("listClassrooms", "/classrooms", "Kelas pribadi guru"),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[classroomList], error) {
			items, err := classrooms(ctx, s.pool, accounts.From(ctx).ID)
			return httpx.OK(classroomList{Items: items}), err
		})

	huma.Register(s.api, s.reading("getClassroom", "/classrooms/{id}", "Kelas pribadi beserta siswanya"),
		func(ctx context.Context, in *ClassroomPath) (*httpx.Out[ClassroomDetail], error) {
			v, err := detail(ctx, s.pool, accounts.From(ctx).ID, in.ID)
			return httpx.OK(v), err
		})

	type classroomCreateInput struct {
		Body struct {
			Name         string `json:"name" minLength:"1" maxLength:"40"`
			Grade        int    `json:"grade" minimum:"1" maximum:"6"`
			AcademicYear int    `json:"academicYear" minimum:"2000" maximum:"2100"`
		}
	}
	huma.Register(s.api, s.writing("createClassroom", http.MethodPost, "/classrooms", "Buat kelas pribadi"),
		func(ctx context.Context, in *classroomCreateInput) (*httpx.Out[ClassroomDetail], error) {
			var v ClassroomDetail
			err := s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				name, err := line("name", in.Body.Name)
				if err != nil {
					return err
				}
				var count int
				if err := tx.QueryRow(ctx, `select count(*) from classrooms where account_id = $1 and academic_year = $2`, me.ID, in.Body.AcademicYear).Scan(&count); err != nil {
					return err
				}
				if count >= classroomLimit {
					return errClassroomLimit
				}
				var id string
				err = tx.QueryRow(ctx, `insert into classrooms (account_id, name, grade, academic_year) values ($1, $2, $3, $4) returning id`,
					me.ID, name, in.Body.Grade, in.Body.AcademicYear).Scan(&id)
				if db.IsUnique(err, "classrooms_name") {
					return errClassroomName
				}
				if err != nil {
					return err
				}
				v, err = detail(ctx, tx, me.ID, id)
				return err
			})
			return httpx.OK(v), err
		})

	type classroomUpdateInput struct {
		ClassroomPath
		Body struct {
			Version int    `json:"version"`
			Name    string `json:"name" minLength:"1" maxLength:"40"`
			Grade   int    `json:"grade" minimum:"1" maximum:"6"`
		}
	}
	huma.Register(s.api, s.writing("updateClassroom", http.MethodPut, "/classrooms/{id}", "Ubah nama atau tingkat kelas"),
		func(ctx context.Context, in *classroomUpdateInput) (*httpx.Out[ClassroomDetail], error) {
			return s.changeClassroom(ctx, in.ID, in.Body.Version, func(tx pgx.Tx, c Classroom) error {
				name, err := line("name", in.Body.Name)
				if err != nil {
					return err
				}
				_, err = tx.Exec(ctx, `update classrooms set name = $2, grade = $3 where id = $1`, c.ID, name, in.Body.Grade)
				return err
			})
		})

	type VersionQuery struct {
		Version int `query:"version" required:"true"`
	}
	type classroomDeleteInput struct {
		ClassroomPath
		VersionQuery
	}
	huma.Register(s.api, s.writing("deleteClassroom", http.MethodDelete, "/classrooms/{id}", "Hapus kelas beserta siswa, nilai, absensi, dan catatannya"),
		func(ctx context.Context, in *classroomDeleteInput) (*struct{}, error) {
			return nil, s.change(ctx, func(tx pgx.Tx, me accounts.Account) error {
				if _, err := own(ctx, tx, me.ID, in.ID); err != nil {
					return err
				}
				err := updated(ctx, tx, `delete from classrooms where id = $1 and version = $2`, in.ID, in.Version)
				if db.IsForeignKey(err) {
					err = errClassroomInUse
				}
				return err
			})
		})

	type studentsInput struct {
		ClassroomPath
		Body struct {
			Version  int           `json:"version"`
			Students []StudentBody `json:"students" minItems:"1" maxItems:"60"`
		}
	}
	huma.Register(s.api, s.writing("addStudents", http.MethodPost, "/classrooms/{id}/students", "Tambah atau impor siswa"),
		func(ctx context.Context, in *studentsInput) (*httpx.Out[ClassroomDetail], error) {
			return s.changeClassroom(ctx, in.ID, in.Body.Version, func(tx pgx.Tx, c Classroom) error {
				if c.StudentCount+len(in.Body.Students) > studentLimit {
					return errStudentLimit
				}
				for _, st := range in.Body.Students {
					name, err := line("name", st.Name)
					if err != nil {
						return err
					}
					if _, err := tx.Exec(ctx, `insert into students (classroom_id, name, roll_number, nisn) values ($1, $2, $3, $4)`, c.ID, name, st.RollNumber, st.NISN); err != nil {
						return err
					}
				}
				return nil
			})
		})

	type studentUpdateInput struct {
		ClassroomPath
		StudentID string `path:"studentId" format:"uuid"`
		Body      struct {
			StudentBody
			Version int     `json:"version"`
			LeftOn  *string `json:"leftOn" format:"date"`
		}
	}
	huma.Register(s.api, s.writing("updateStudent", http.MethodPut, "/classrooms/{id}/students/{studentId}", "Ubah siswa atau tandai keluar"),
		func(ctx context.Context, in *studentUpdateInput) (*httpx.Out[ClassroomDetail], error) {
			return s.changeClassroom(ctx, in.ID, in.Body.Version, func(tx pgx.Tx, c Classroom) error {
				name, err := line("name", in.Body.Name)
				if err != nil {
					return err
				}
				tag, err := tx.Exec(ctx, `update students set name = $3, roll_number = $4, nisn = $5, left_on = $6::date where id = $1 and classroom_id = $2`,
					in.StudentID, c.ID, name, in.Body.RollNumber, in.Body.NISN, in.Body.LeftOn)
				if err == nil && tag.RowsAffected() == 0 {
					return errStudent
				}
				return err
			})
		})

	type studentDeleteInput struct {
		ClassroomPath
		VersionQuery
		StudentID string `path:"studentId" format:"uuid"`
	}
	remove := s.writing("deleteStudent", http.MethodDelete, "/classrooms/{id}/students/{studentId}", "Hapus siswa yang belum punya catatan apa pun")
	remove.DefaultStatus = http.StatusOK
	huma.Register(s.api, remove,
		func(ctx context.Context, in *studentDeleteInput) (*httpx.Out[ClassroomDetail], error) {
			return s.changeClassroom(ctx, in.ID, in.Version, func(tx pgx.Tx, c Classroom) error {
				var recorded bool
				err := tx.QueryRow(ctx, `select exists (select 1 from scores where student_id = s.id) or exists (select 1 from attendance_marks where student_id = s.id)
						or exists (select 1 from student_notes where student_id = s.id) or exists (select 1 from score_descriptions where student_id = s.id)
					from students s where s.id = $1 and s.classroom_id = $2`, in.StudentID, c.ID).Scan(&recorded)
				if errors.Is(err, pgx.ErrNoRows) {
					return errStudent
				}
				if err != nil {
					return err
				}
				if recorded {
					return errStudentRecords
				}
				_, err = tx.Exec(ctx, `delete from students where id = $1`, in.StudentID)
				return err
			})
		})

	type RollNumber struct {
		StudentID  string `json:"studentId" format:"uuid"`
		RollNumber int    `json:"rollNumber" minimum:"1" maximum:"60"`
	}
	type renumberInput struct {
		ClassroomPath
		Body struct {
			Version int          `json:"version"`
			Order   []RollNumber `json:"order" minItems:"1" maxItems:"60" doc:"Setiap siswa kelas satu kali"`
		}
	}
	huma.Register(s.api, s.writing("renumberStudents", http.MethodPut, "/classrooms/{id}/roll-numbers", "Tukar No. absen sekaligus"),
		func(ctx context.Context, in *renumberInput) (*httpx.Out[ClassroomDetail], error) {
			return s.changeClassroom(ctx, in.ID, in.Body.Version, func(tx pgx.Tx, c Classroom) error {
				ids, numbers := make([]string, len(in.Body.Order)), make([]int, len(in.Body.Order))
				seen := map[string]bool{}
				for i, r := range in.Body.Order {
					ids[i], numbers[i], seen[r.StudentID] = r.StudentID, r.RollNumber, true
				}
				if len(seen) != len(ids) || len(ids) != c.StudentCount {
					return errRollOrder
				}
				tag, err := tx.Exec(ctx, `update students s set roll_number = n.number from unnest($2::uuid[], $3::int[]) n (id, number) where s.id = n.id and s.classroom_id = $1`, c.ID, ids, numbers)
				if err == nil && int(tag.RowsAffected()) != len(ids) {
					return errStudent
				}
				return err
			})
		})
}
