package review

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
)

// fewStudents is the size below which figures of a group would tell something about single students.
const fewStudents = 5

type Term struct {
	AcademicYear int `json:"academicYear"`
	Semester     int `json:"semester" enum:"1,2"`
}

// Readiness only counts what teachers handed in. What they keep to themselves is not even counted.
type Readiness struct {
	Materials  int `json:"materials"`
	Media      int `json:"media"`
	Worksheets int `json:"worksheets"`
	Exams      int `json:"exams"`
	Blueprints int `json:"blueprints" doc:"Naskah ujian dengan kisi-kisi lengkap"`
}

func (r *Readiness) add(o Readiness) {
	r.Materials += o.Materials
	r.Media += o.Media
	r.Worksheets += o.Worksheets
	r.Exams += o.Exams
	r.Blueprints += o.Blueprints
}

type TeacherReadiness struct {
	ID   string `json:"id" format:"uuid" doc:"Keanggotaan"`
	Name string `json:"name"`
	Role string `json:"role" enum:"ADMIN,OPERATOR,TEACHER"`
	Readiness
}

// ClassGroup is one class, or one assessment of it. Its figures are null while they would describe too few students.
type ClassGroup struct {
	ClassID   string   `json:"classId" format:"uuid"`
	Class     string   `json:"class"`
	Grade     int      `json:"grade" doc:"0 bila nama kelas tidak menyebutkannya"`
	TeacherID *string  `json:"teacherId" format:"uuid" doc:"Guru kelas, bila pembaca boleh melihatnya"`
	Teacher   string   `json:"teacher"`
	Title     string   `json:"title" doc:"Nama penilaian"`
	Day       string   `json:"day" doc:"Tanggal penilaian"`
	Students  *int     `json:"students"`
	Days      *int     `json:"days" doc:"Hari presensi yang tercatat"`
	Value     *float64 `json:"value" doc:"Rata-rata nilai, atau persen kehadiran"`

	sum, count float64
}

func (g ClassGroup) hidden() bool { return g.Students == nil }

type Figures struct {
	Groups  []ClassGroup `json:"groups"`
	Hidden  int          `json:"hidden" doc:"Kelompok kecil yang tidak dirinci dan tidak dihitung"`
	Value   *float64     `json:"value" doc:"Seluruh sekolah, dari kelompok yang tampil saja"`
	Records int          `json:"records" doc:"Nilai atau siswa di balik angka sekolah"`
}

// figures hides small groups and adds up the rest. A total that included them would give them away by subtraction.
func figures(groups []ClassGroup, records func(ClassGroup) int, scale float64) Figures {
	f := Figures{Groups: groups}
	sum, count := 0.0, 0.0
	for i := range groups {
		g := &groups[i]
		if *g.Students < fewStudents {
			g.Students, g.Days, g.Value = nil, nil, nil
			f.Hidden++
			continue
		}
		f.Records += records(*g)
		sum, count = sum+g.sum, count+g.count
	}
	if count > 0 {
		value := round(sum/count*scale, 2)
		f.Value = &value
	}
	return f
}

type Overview struct {
	Term
	Members        int                `json:"members" doc:"Staf aktif"`
	Readiness      Readiness          `json:"readiness"`
	Teachers       []TeacherReadiness `json:"teachers"`
	TeachersHidden bool               `json:"teachersHidden" doc:"Rincian per guru tidak dibuka untuk operator"`
	Grades         Figures            `json:"grades"`
	Presence       Figures            `json:"presence"`
}

func (v *Overview) hideTeachers() {
	v.Teachers, v.TeachersHidden = []TeacherReadiness{}, true
	for _, f := range []*Figures{&v.Grades, &v.Presence} {
		for i := range f.Groups {
			f.Groups[i].TeacherID, f.Groups[i].Teacher = nil, ""
		}
	}
}

func seesTeachers(ctx context.Context, q db.Q, schoolID string) (open bool, err error) {
	err = q.QueryRow(ctx, `select operator_sees_teachers from schools where id = $1`, schoolID).Scan(&open)
	return open, err
}

func overview(ctx context.Context, q db.Q, m schools.Member, term Term, named bool) (v Overview, err error) {
	v = Overview{Term: term, Teachers: []TeacherReadiness{}, TeachersHidden: !named}
	rows, err := q.Query(ctx, `select m.id, a.name, m.role, count(x.id) filter (where f.kind = 'MATERIAL'), coalesce(sum(x.media), 0)::int, count(x.id) filter (where f.kind = 'LKPD'),
			count(x.id) filter (where f.kind = 'EXAM'), count(x.id) filter (where x.blueprint)
		from memberships m join accounts a on a.id = m.account_id left join frozen_copies f on f.owner_id = m.id
			left join submissions x on x.id = f.id and x.withdrawn_at is null and x.academic_year = $2 and x.semester = $3
		where m.school_id = $1 and m.ended_at is null group by m.id, a.name order by lower(a.name), m.id`, m.SchoolID, term.AcademicYear, term.Semester)
	if err != nil {
		return v, err
	}
	all, err := pgx.CollectRows(rows, pgx.RowToStructByPos[TeacherReadiness])
	if err != nil {
		return v, err
	}
	v.Members = len(all)
	for _, t := range all {
		v.Readiness.add(t.Readiness)
		if named || t.ID == m.ID {
			v.Teachers = append(v.Teachers, t)
		}
	}
	// The names of homeroom teachers follow the same rule as the list of teachers.
	const class = `c.id, c.name, case when $4 or c.homeroom_id = $5 then c.homeroom_id end, case when $4 or c.homeroom_id = $5 then coalesce(a.name, '') else '' end`
	const from = ` join official_classes c on c.id = r.class_id left join memberships m on m.id = c.homeroom_id left join accounts a on a.id = m.account_id
		where c.school_id = $1 and academic_year_of(r.day) = $2 and semester_of(r.day) = $3 group by c.id, c.name, c.homeroom_id, a.name`
	args := []any{m.SchoolID, term.AcademicYear, term.Semester, named, m.ID}
	read := func(sql string, scan func(g *ClassGroup) []any) ([]ClassGroup, error) {
		rows, err := q.Query(ctx, sql, args...)
		if err != nil {
			return nil, err
		}
		return pgx.CollectRows(rows, func(row pgx.CollectableRow) (g ClassGroup, err error) {
			err = row.Scan(append([]any{&g.ClassID, &g.Class, &g.TeacherID, &g.Teacher}, scan(&g)...)...)
			g.Grade = gradeOf(g.Class)
			return g, err
		})
	}
	grades, err := read(`select `+class+`, r.title, to_char(r.day, 'YYYY-MM-DD'), count(s.value)::int, round(avg(s.value), 2)::float8, sum(s.value)::float8, count(s.value)::float8
		from official_assessments r join official_scores s on s.assessment_id = r.id`+from+`, r.id, r.title, r.day order by lower(c.name), r.day, r.title`, func(g *ClassGroup) []any {
		return []any{&g.Title, &g.Day, &g.Students, &g.Value, &g.sum, &g.count}
	})
	if err != nil {
		return v, err
	}
	presence, err := read(`select `+class+`, count(distinct r.student_id)::int, count(distinct r.day)::int, round(100.0 * count(*) filter (where r.status = 'H') / count(*), 2)::float8,
		(count(*) filter (where r.status = 'H'))::float8, count(*)::float8 from official_attendance r`+from+` order by lower(c.name)`, func(g *ClassGroup) []any {
		return []any{&g.Students, &g.Days, &g.Value, &g.sum, &g.count}
	})
	if err != nil {
		return v, err
	}
	v.Grades = figures(grades, func(g ClassGroup) int { return *g.Students }, 1)
	v.Presence = figures(presence, func(g ClassGroup) int { return *g.Students }, 100)
	return v, nil
}

// LessonRecord is either a journal of an official class, or a personal reflection that its teacher opened to the school.
type LessonRecord struct {
	ID         string `json:"id" format:"uuid"`
	Day        string `json:"day" format:"date"`
	Start      *int   `json:"start" doc:"Menit sejak tengah malam"`
	End        *int   `json:"end"`
	Teacher    string `json:"teacher"`
	Class      string `json:"class"`
	Grade      int    `json:"grade"`
	Subject    string `json:"subject"`
	Status     string `json:"status" enum:"TAUGHT,NOT_TAUGHT,REPLACED"`
	Topic      string `json:"topic"`
	Note       string `json:"note"`
	Reflection string `json:"reflection"`
}

type lessonRecords struct {
	Items []LessonRecord `json:"items"`
}

func (s *Service) registerOverview() {
	type termInput struct {
		AcademicYear int `query:"academicYear" minimum:"2000" maximum:"2100" required:"true"`
		Semester     int `query:"semester" enum:"1,2" required:"true"`
	}
	huma.Register(s.api, s.sch.Op("getOverview", http.MethodGet, "/school/overview", "Angka sekolah dalam satu semester, tanpa nama siswa", schools.Staff),
		func(ctx context.Context, in *termInput) (*httpx.Out[Overview], error) {
			var v Overview
			m := schools.From(ctx)
			err := accounts.Snapshot(ctx, s.pool, func(tx pgx.Tx, _ accounts.Account) error {
				open, err := seesTeachers(ctx, tx, m.SchoolID)
				if err != nil {
					return err
				}
				v, err = overview(ctx, tx, m, Term{in.AcademicYear, in.Semester}, open || m.Is(schools.Admin))
				return err
			})
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.sch.Op("listLessonRecords", http.MethodGet, "/school/lesson-records", "Jurnal kelas resmi dan refleksi yang dibuka gurunya", schools.Staff),
		func(ctx context.Context, in *termInput) (*httpx.Out[lessonRecords], error) {
			rows, err := s.pool.Query(ctx, `select r.id, to_char(r.day, 'YYYY-MM-DD') as day, null::int as start, null::int, a.name, c.name, 0, '', 'TAUGHT', r.title, r.note, ''
					from official_journals r join official_classes c on c.id = r.class_id join memberships m on m.id = r.recorded_by join accounts a on a.id = m.account_id
					where c.school_id = $1 and academic_year_of(r.day) = $2 and semester_of(r.day) = $3
				union all
				select l.id, to_char(l.day, 'YYYY-MM-DD'), l.start_minute::int, l.end_minute::int, a.name, l.class_name, 0, l.subject, l.status, l.topic, '', l.reflection
					from teaching_logs l join memberships m on m.account_id = l.account_id and m.ended_at is null join accounts a on a.id = l.account_id
					where m.school_id = $1 and l.share_reflection and l.reflection <> '' and l.day >= m.joined_at::date and academic_year_of(l.day) = $2 and semester_of(l.day) = $3
				order by day desc, start nulls first, 1`, schools.From(ctx).SchoolID, in.AcademicYear, in.Semester)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[LessonRecord])
			for i := range items {
				items[i].Grade = gradeOf(items[i].Class)
			}
			return httpx.OK(lessonRecords{Items: items}), err
		})
}
