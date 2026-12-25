package official

import (
	"context"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
)

type Lesson struct {
	ClassID     string `json:"classId" format:"uuid"`
	ClassName   string `json:"className"`
	TeacherID   string `json:"teacherId" format:"uuid"`
	TeacherName string `json:"teacherName"`
	Weekday     int    `json:"weekday" minimum:"0" maximum:"6" doc:"0 untuk Minggu"`
	Start       int    `json:"start" doc:"Menit sejak pukul 00.00"`
	End         int    `json:"end"`
	Subject     string `json:"subject"`
	Room        string `json:"room"`
	Valid       bool   `json:"valid" doc:"Salah bila gurunya sudah tidak aktif"`
}

type Timetable struct {
	AcademicYear     int        `json:"academicYear"`
	Semester         int        `json:"semester"`
	Timezone         string     `json:"timezone"`
	Today            string     `json:"today" format:"date"`
	PublishedVersion int        `json:"publishedVersion" doc:"Nol bila belum pernah terbit"`
	PublishedAt      *time.Time `json:"publishedAt,omitempty"`
	DaysOff          []string   `json:"daysOff"`
	Lessons          []Lesson   `json:"lessons"`
}

type TimetableConflict struct {
	Weekday int    `json:"weekday"`
	Start   int    `json:"start"`
	Kind    string `json:"kind" enum:"class,teacher,room"`
	Name    string `json:"name"`
	Message string `json:"message"`
}

type TimetableDraft struct {
	Timetable
	Version   int                 `json:"version" doc:"Nol sebelum draf pertama disimpan"`
	Conflicts []TimetableConflict `json:"conflicts"`
	Changed   bool                `json:"changed" doc:"Draf berbeda dari jadwal terbit"`
}

// readTimetable loads the draft or the published lessons of the school's current semester. Teachers only receive their own.
func readTimetable(ctx context.Context, q db.Q, m schools.Member, published bool) (t Timetable, id *string, version int, err error) {
	t = Timetable{DaysOff: []string{}, Lessons: []Lesson{}}
	err = q.QueryRow(ctx, `select s.academic_year, s.semester, s.timezone, to_char(now() at time zone s.timezone, 'YYYY-MM-DD'),
			t.id, coalesce(t.version, 0), coalesce(t.published_version, 0), t.published_at
		from schools s left join timetables t on t.school_id = s.id and t.academic_year = s.academic_year and t.semester = s.semester where s.id = $1`, m.SchoolID).
		Scan(&t.AcademicYear, &t.Semester, &t.Timezone, &t.Today, &id, &version, &t.PublishedVersion, &t.PublishedAt)
	if err != nil || id == nil {
		return t, id, version, err
	}
	rows, err := q.Query(ctx, `select l.class_id, c.name, l.teacher_id, a.name, l.weekday, l.start_minute, l.end_minute, l.subject, l.room, m.ended_at is null and m.role = 'TEACHER'
		from lessons l join official_classes c on c.id = l.class_id join memberships m on m.id = l.teacher_id join accounts a on a.id = m.account_id
		where l.timetable_id = $1 and l.published = $2 and ($3 <> 'TEACHER' or l.teacher_id = $4)
		order by l.weekday, l.start_minute, c.name`, *id, published, m.Role, m.ID)
	if err != nil {
		return t, id, version, err
	}
	if t.Lessons, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Lesson]); err != nil {
		return t, id, version, err
	}
	rows, err = q.Query(ctx, `select to_char(day, 'YYYY-MM-DD') from timetable_days_off where timetable_id = $1 and published = $2 order by day`, *id, published)
	if err != nil {
		return t, id, version, err
	}
	t.DaysOff, err = pgx.CollectRows(rows, pgx.RowTo[string])
	return t, id, version, err
}

var weekdays = []string{"Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"}

// conflicts reports every lesson that starts before an earlier one of the same class, teacher or room has ended.
func conflicts(lessons []Lesson) []TimetableConflict {
	type slot struct {
		kind, key string
		weekday   int
	}
	sorted := slices.Clone(lessons)
	slices.SortStableFunc(sorted, func(a, b Lesson) int { return a.Start - b.Start })
	last := map[slot]Lesson{}
	found := []TimetableConflict{}
	for _, l := range sorted {
		for _, r := range []struct{ kind, key, name string }{
			{"class", l.ClassID, "Kelas " + l.ClassName},
			{"teacher", l.TeacherID, l.TeacherName},
			{"room", strings.ToLower(l.Room), "Ruang " + l.Room},
		} {
			if r.key == "" {
				continue
			}
			k := slot{r.kind, r.key, l.Weekday}
			prev, busy := last[k]
			if busy && prev.End > l.Start {
				found = append(found, TimetableConflict{Weekday: l.Weekday, Start: l.Start, Kind: r.kind, Name: r.name,
					Message: fmt.Sprintf("%s %02d.%02d: %s dipakai %s kelas %s dan %s kelas %s.", weekdays[l.Weekday], l.Start/60, l.Start%60, r.name, prev.Subject, prev.ClassName, l.Subject, l.ClassName)})
			}
			if !busy || l.End > prev.End {
				last[k] = l
			}
		}
	}
	return found
}

func readDraft(ctx context.Context, q db.Q, m schools.Member) (TimetableDraft, *string, error) {
	t, id, version, err := readTimetable(ctx, q, m, false)
	d := TimetableDraft{Timetable: t, Version: version, Conflicts: conflicts(t.Lessons)}
	if err != nil || id == nil {
		return d, id, err
	}
	live, _, _, err := readTimetable(ctx, q, m, true)
	d.Changed = !slices.Equal(live.Lessons, t.Lessons) || !slices.Equal(live.DaysOff, t.DaysOff)
	return d, id, err
}

func (s *Service) registerTimetable() {
	huma.Register(s.api, s.sch.Op("getTimetable", http.MethodGet, "/school/timetable", "Jadwal terbit. Guru hanya menerima pelajarannya sendiri", schools.Members),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[Timetable], error) {
			t, _, _, err := readTimetable(ctx, s.pool, schools.From(ctx), true)
			if err != nil {
				return nil, err
			}
			t.Lessons = slices.DeleteFunc(t.Lessons, func(l Lesson) bool { return !l.Valid })
			return httpx.OK(t), nil
		})

	huma.Register(s.api, s.sch.Op("getTimetableDraft", http.MethodGet, "/school/timetable/draft", "Draf jadwal semester aktif beserta benturannya", schools.Admins),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[TimetableDraft], error) {
			d, _, err := readDraft(ctx, s.pool, schools.From(ctx))
			if err != nil {
				return nil, err
			}
			return httpx.OK(d), nil
		})

	type LessonInput struct {
		ClassID   string `json:"classId" format:"uuid"`
		TeacherID string `json:"teacherId" format:"uuid"`
		Weekday   int    `json:"weekday" minimum:"0" maximum:"6"`
		Start     int    `json:"start" minimum:"0" maximum:"1438"`
		End       int    `json:"end" minimum:"1" maximum:"1439"`
		Subject   string `json:"subject" minLength:"1" maxLength:"100"`
		Room      string `json:"room,omitempty" maxLength:"60"`
	}
	type draftInput struct {
		Body struct {
			Version  int           `json:"version"`
			Timezone string        `json:"timezone,omitempty" enum:"Asia/Jakarta,Asia/Makassar,Asia/Jayapura" doc:"Mengubah zona waktu sekolah. Kosong bila tetap"`
			DaysOff  []string      `json:"daysOff" maxItems:"190" format:"date"`
			Lessons  []LessonInput `json:"lessons" maxItems:"2000"`
		}
	}
	huma.Register(s.api, s.sch.Op("saveTimetableDraft", http.MethodPut, "/school/timetable/draft", "Simpan seluruh draf jadwal", schools.Admins),
		func(ctx context.Context, in *draftInput) (*httpx.Out[TimetableDraft], error) {
			var d TimetableDraft
			err := s.sch.Change(ctx, schools.Admins, func(tx pgx.Tx, m schools.Member) error {
				_, id, version, err := readTimetable(ctx, tx, m, false)
				if err != nil {
					return err
				}
				if version != in.Body.Version {
					return httpx.ErrVersion
				}
				if id == nil {
					err = tx.QueryRow(ctx, `insert into timetables (school_id, academic_year, semester) select id, academic_year, semester from schools where id = $1 returning id`, m.SchoolID).Scan(&id)
				} else {
					_, err = tx.Exec(ctx, `update timetables set version = version + 1 where id = $1`, *id)
				}
				if err != nil {
					return err
				}
				if err := replaceDraft(ctx, tx, m, *id, in.Body.DaysOff, func(b *pgx.Batch) error {
					for i, l := range in.Body.Lessons {
						subject, err := clean(fmt.Sprintf("lessons[%d].subject", i), l.Subject)
						if err != nil {
							return err
						}
						if l.End <= l.Start {
							return httpx.FailField(fmt.Sprintf("lessons[%d].end", i), "Jam selesai harus setelah jam mulai.")
						}
						// The joins keep classes and teachers of another school out of the timetable.
						b.Queue(`insert into lessons (timetable_id, published, class_id, teacher_id, weekday, start_minute, end_minute, subject, room)
							select t.id, false, c.id, m.id, $4, $5, $6, $7, $8 from timetables t
							join official_classes c on c.school_id = t.school_id and c.academic_year = t.academic_year and c.id = $2
							join memberships m on m.school_id = t.school_id and m.id = $3 and m.role = 'TEACHER' and m.ended_at is null
							where t.id = $1`, *id, l.ClassID, l.TeacherID, l.Weekday, l.Start, l.End, subject, strings.Join(strings.Fields(l.Room), " "))
					}
					return nil
				}); err != nil {
					return err
				}
				// The school version moves too, so an open settings form cannot put the old zone back.
				if _, err := tx.Exec(ctx, `update schools set timezone = $2, version = version + 1 where id = $1 and $2 <> '' and timezone <> $2`, m.SchoolID, in.Body.Timezone); err != nil {
					return err
				}
				if err := schools.Log(ctx, tx, m, "timetable.draft_saved", id); err != nil {
					return err
				}
				d, _, err = readDraft(ctx, tx, m)
				return err
			})
			if err != nil {
				return nil, err
			}
			return httpx.OK(d), nil
		})

	type publishInput struct {
		Body struct {
			Version int `json:"version"`
		}
	}
	huma.Register(s.api, s.sch.Op("publishTimetable", http.MethodPost, "/school/timetable/publication", "Terbitkan draf jadwal", schools.Admins),
		func(ctx context.Context, in *publishInput) (*httpx.Out[TimetableDraft], error) {
			var d TimetableDraft
			err := s.sch.Change(ctx, schools.Admins, func(tx pgx.Tx, m schools.Member) error {
				draft, id, err := readDraft(ctx, tx, m)
				if err != nil {
					return err
				}
				if id == nil || draft.Version != in.Body.Version {
					return httpx.ErrVersion
				}
				if len(draft.Conflicts) > 0 {
					return httpx.Fail(http.StatusConflict, "TIMETABLE_CONFLICT", draft.Conflicts[0].Message)
				}
				for _, l := range draft.Lessons {
					if !l.Valid {
						return httpx.Fail(http.StatusConflict, "TIMETABLE_TEACHER_GONE", l.TeacherName+" sudah tidak mengajar di sekolah ini. Ganti gurunya sebelum terbit.")
					}
				}
				b := &pgx.Batch{}
				b.Queue(`delete from lessons where timetable_id = $1 and published`, *id)
				b.Queue(`insert into lessons (timetable_id, published, class_id, teacher_id, weekday, start_minute, end_minute, subject, room)
					select timetable_id, true, class_id, teacher_id, weekday, start_minute, end_minute, subject, room from lessons where timetable_id = $1 and not published`, *id)
				b.Queue(`delete from timetable_days_off where timetable_id = $1 and published`, *id)
				b.Queue(`insert into timetable_days_off (timetable_id, published, day) select timetable_id, true, day from timetable_days_off where timetable_id = $1 and not published`, *id)
				// Raising the version closes every attendance session opened under the previous timetable.
				b.Queue(`update timetables set published_version = published_version + 1, published_at = now() where id = $1`, *id)
				if err := tx.SendBatch(ctx, b).Close(); err != nil {
					return err
				}
				if err := schools.Log(ctx, tx, m, "timetable.published", id); err != nil {
					return err
				}
				d, _, err = readDraft(ctx, tx, m)
				return err
			})
			if err != nil {
				return nil, err
			}
			return httpx.OK(d), nil
		})
}

func replaceDraft(ctx context.Context, tx pgx.Tx, m schools.Member, id string, daysOff []string, lessons func(*pgx.Batch) error) error {
	b := &pgx.Batch{}
	b.Queue(`delete from lessons where timetable_id = $1 and not published`, id)
	b.Queue(`delete from timetable_days_off where timetable_id = $1 and not published`, id)
	head := b.Len()
	for _, day := range daysOff {
		b.Queue(`insert into timetable_days_off (timetable_id, published, day) select t.id, false, $2::date from timetables t
			where t.id = $1 and t.academic_year = academic_year_of($2::date) and t.semester = semester_of($2::date) on conflict do nothing`, id, day)
	}
	first := b.Len()
	if err := lessons(b); err != nil {
		return err
	}
	results := tx.SendBatch(ctx, b)
	defer results.Close()
	for i := range b.Len() {
		tag, err := results.Exec()
		if err != nil {
			return err
		}
		if i >= first && tag.RowsAffected() == 0 {
			return httpx.FailField(fmt.Sprintf("lessons[%d]", i-first), "Pilih kelas tahun ajaran ini dan guru aktif sekolah ini.")
		}
		if i >= head && i < first && tag.RowsAffected() == 0 {
			// A repeated day is harmless, so only a day outside the semester is refused.
			if !slices.Contains(daysOff[:i-head], daysOff[i-head]) {
				return httpx.FailField("daysOff", "Tanggal libur harus berada dalam semester jadwal.")
			}
		}
	}
	return nil
}
