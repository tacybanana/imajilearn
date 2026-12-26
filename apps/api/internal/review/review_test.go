package review_test

import (
	"bytes"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/xuri/excelize/v2"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

type body = map[string]any

func id(n int) string { return fmt.Sprintf("00000000-0000-4000-8000-%012d", n) }

const (
	exam = `{"type":"daily","semester":1,"minutes":60,"difficulty":"easy","counts":{"multipleChoice":0,"shortAnswer":1,"essay":0},"summary":"RAHASIA-SUMBER","header":{},"questions":[
	{"id":"isian","form":"shortAnswer","difficulty":"easy","prompt":"Alat napas ikan?","options":[],"answer":"Insang","explanation":"","rubric":"","indicator":"Menyebut alat napas","level":"C1","score":5}]}`
	blankExam = `{"type":"daily","semester":1,"minutes":60,"difficulty":"easy","counts":{"multipleChoice":0,"shortAnswer":1,"essay":0},"summary":"","header":{},"questions":[
	{"id":"isian","form":"shortAnswer","difficulty":"easy","prompt":"","options":[],"answer":"","explanation":"","rubric":"","level":"C1","score":5}]}`
	matching = `{"type":"matching","difficulty":"easy","count":2,"template":"","instruction":"Jodohkan.","notes":"","picture":"","matching":{"pairs":[{"left":"Ikan","right":"Insang","evidence":""},{"left":"Manusia","right":"Paru-paru","evidence":""}]}}`
	reading  = `{"title":"Napas","sections":[{"heading":"Napas","body":"Ikan bernapas dengan insang."}],"quiz":[]}`
)

type school struct {
	app                    *apitest.App
	admin, operator        *apitest.Client
	rani, tono             *apitest.Client
	raniID, tonoID         string
	exam, worksheet, media string
	year, semester         int
}

func open(t *testing.T) *school {
	t.Helper()
	app := apitest.New(t)
	s := &school{app: app, admin: app.PaidSchool("SD Uji", "admin@example.test"), exam: id(1), worksheet: id(2), media: id(4)}
	s.operator = app.Join(s.admin, "Staf", "staf@example.test", "OPERATOR")
	s.rani = app.Join(s.admin, "Bu Rani", "rani@example.test", "TEACHER")
	s.tono = app.Join(s.admin, "Pak Tono", "tono@example.test", "TEACHER")
	s.raniID, s.tonoID = s.rani.Get("/school").Str("membershipId"), s.tono.Get("/school").Str("membershipId")
	now := time.Now().In(time.FixedZone("WIB", 7*3600))
	s.year, s.semester = now.Year(), 1
	if now.Month() < time.July {
		s.year, s.semester = now.Year()-1, 2
	}
	app.Exec(`update schools set academic_year = $1, semester = $2`, s.year, s.semester)
	s.document(1, "exam", exam)
	s.document(2, "worksheet", matching)
	s.rani.Upload("/materials", map[string]string{"id": id(3), "title": "Pernapasan", "text": "Ikan bernapas dengan insang."}, "", nil).OK()
	app.Exec(`insert into media (id, account_id, material_id, kind, pages, title, status, content, generated_at) values ($1, $2, $3, 'reading', '{}', 'Bacaan napas', 'ready', $4::jsonb, now())`, id(4), s.rani.ID, id(3), reading)
	return s
}

func (s *school) document(n int, kind, content string) {
	s.app.Exec(`insert into documents (id, account_id, kind, title, subject, grade, body, status, generated_at) values ($1, $2, $3, 'Naskah napas', 'IPAS', 5, $4::jsonb, 'ready', now())`, id(n), s.rani.ID, kind, content)
}

func (s *school) submission(n int, kind, source string) body {
	return body{"id": id(n), "kind": kind, "sourceId": source, "academicYear": s.year, "semester": s.semester}
}

func (s *school) term() string {
	return fmt.Sprintf("?academicYear=%d&semester=%d", s.year, s.semester)
}

// stranger is the admin of another paid school.
func (s *school) stranger() *apitest.Client { return s.app.PaidSchool("SD Lain", "lain@example.test") }

func TestSubmissionsAreFrozenCopies(t *testing.T) {
	t.Parallel()
	s := open(t)
	path := "/school/submissions/" + id(10)
	s.rani.Post("/school/submissions", s.submission(10, "EXAM", s.exam)).OK().Is("title", "Naskah napas").Is("teacher", "Bu Rani")
	s.rani.Post("/school/submissions", s.submission(10, "EXAM", s.exam)).OK()
	if n := s.app.Count(`select count(*) from submissions`); n != 1 {
		t.Fatalf("a retry made %d submissions", n)
	}
	got := s.operator.Get(path).OK().Is("content.exam.questions.0.answer", "Insang")
	if strings.Contains(string(got.Raw), "RAHASIA") {
		t.Fatal("the text behind the exam went along")
	}
	s.app.Exec(`update documents set title = 'Berubah', body = $2::jsonb where id = $1`, s.exam, blankExam)
	s.admin.Get(path).OK().Is("title", "Naskah napas").Is("content.exam.questions.0.prompt", "Alat napas ikan?")
	s.rani.Post("/school/submissions", s.submission(11, "EXAM", s.exam)).Fails(409, "DOCUMENT_INCOMPLETE")

	s.tono.Post("/school/submissions", s.submission(12, "LKPD", s.worksheet)).Fails(404, "DOCUMENT_NOT_FOUND")
	s.tono.Get(path).Fails(404, "SUBMISSION_NOT_FOUND")
	s.stranger().Get(path).Fails(404, "SUBMISSION_NOT_FOUND")
	if n := s.tono.Get("/school/submissions").OK().Len("items"); n != 0 {
		t.Fatalf("a colleague sees %d submissions", n)
	}

	material := s.submission(13, "MATERIAL", id(3))
	material["mediaId"] = s.media
	s.rani.Post("/school/submissions", material).OK().Is("title", "Bacaan napas")
	s.admin.Get("/school/submissions/"+id(13)).OK().Is("content.text", "Ikan bernapas dengan insang.").Is("content.media.0.kind", "reading")
	s.admin.Get("/school/submissions/"+id(13)+"/files/0-picture-0").Fails(404, "FILE_NOT_FOUND")

	s.admin.Do("DELETE", path, nil).Fails(403, "FORBIDDEN")
	s.rani.Do("DELETE", path, nil).OK()
	s.rani.Do("DELETE", path, nil).OK()
	s.admin.Get(path).Fails(404, "SUBMISSION_NOT_FOUND")
	s.rani.Get(path).OK()
	if n := s.admin.Get("/school/submissions").OK().Len("items"); n != 1 {
		t.Fatalf("staff see %d submissions", n)
	}
}

func TestSubmissionFilesAndLimits(t *testing.T) {
	t.Parallel()
	s := open(t)
	picture := append([]byte("\x89PNG\r\n\x1a\n"), make([]byte, 40)...)
	s.app.Exec(`insert into document_pictures (document_id, prompt, body) values ($1, '', $2)`, s.worksheet, picture)
	s.rani.Post("/school/submissions", s.submission(10, "LKPD", s.worksheet)).OK()
	s.admin.Get("/school/submissions/"+id(10)).OK().Is("files.0", "picture")
	file := "/school/submissions/" + id(10) + "/files/picture"
	if r := s.admin.Get(file).OK(); !bytes.Equal(r.Raw, picture) || r.Header.Get("Content-Type") != "image/png" {
		t.Fatal(r.Header, len(r.Raw))
	}
	s.tono.Get(file).Fails(404, "SUBMISSION_NOT_FOUND")

	s.app.Exec(`update document_pictures set body = $2 where document_id = $1`, s.worksheet, make([]byte, 25<<20+1))
	s.rani.Post("/school/submissions", s.submission(11, "LKPD", s.worksheet)).Fails(413, "SUBMISSION_TOO_LARGE")

	s.app.Exec(`with f as (insert into frozen_copies (id, school_id, owner_id, kind, title, content) select gen_random_uuid(), school_id, id, 'EXAM', 'x', '{}' from memberships, generate_series(1, 59) where id = $1 returning id, school_id)
		insert into submissions (id, school_id, academic_year, semester, withdrawn_at) select id, school_id, $2, $3, now() from f`, s.raniID, s.year, s.semester)
	s.rani.Post("/school/submissions", s.submission(12, "EXAM", s.exam)).Fails(409, "SUBMISSION_LIMIT")
	other := s.submission(12, "EXAM", s.exam)
	other["semester"] = 3 - s.semester
	s.rani.Post("/school/submissions", other).OK()
}

func TestLeavingWithdrawsSubmissions(t *testing.T) {
	t.Parallel()
	s := open(t)
	s.rani.Post("/school/submissions", s.submission(10, "EXAM", s.exam)).OK()
	s.admin.Do("DELETE", "/school/members/"+s.raniID, nil).OK()
	s.admin.Get("/school/submissions/"+id(10)).Fails(404, "SUBMISSION_NOT_FOUND")
	s.rani.Get("/school/submissions").Fails(404, "SCHOOL_NOT_FOUND")
}

func TestSupervisionNotes(t *testing.T) {
	t.Parallel()
	s := open(t)
	s.rani.Post("/school/submissions", s.submission(10, "EXAM", s.exam)).OK()
	note := func(n int, teacher, submission string) body {
		return body{"id": id(n), "teacherId": teacher, "submissionId": submission, "focus": "PLANNING", "findings": " Tujuan jelas. ", "followUp": "Tambah contoh."}
	}
	path := "/school/notes/" + id(20)
	s.operator.Post("/school/notes", note(20, s.raniID, id(10))).Fails(403, "FORBIDDEN")
	s.rani.Post("/school/notes", note(20, s.raniID, id(10))).Fails(403, "FORBIDDEN")
	s.admin.Post("/school/notes", note(20, s.tonoID, id(10))).Fails(422, "VALIDATION_FAILED")
	s.admin.Post("/school/notes", note(20, s.raniID, id(10))).OK().Is("status", "DRAFT").Is("findings", "Tujuan jelas.").Is("submission", "Naskah napas")
	for name, c := range map[string]*apitest.Client{"operator": s.operator, "teacher": s.rani} {
		if n := c.Get("/school/notes").OK().Len("items"); n != 0 {
			t.Fatalf("%s sees a draft", name)
		}
	}
	s.rani.Post(path+"/acknowledgement", body{"reply": ""}).Fails(404, "NOTE_NOT_FOUND")
	s.stranger().Post(path+"/share", nil).Fails(404, "NOTE_NOT_FOUND")
	s.admin.Post(path+"/share", nil).OK().Is("status", "SHARED")
	s.admin.Post(path+"/share", nil).Fails(409, "NOTE_SHARED")
	s.tono.Post(path+"/acknowledgement", body{"reply": ""}).Fails(404, "NOTE_NOT_FOUND")
	s.admin.Post(path+"/acknowledgement", body{"reply": ""}).Fails(403, "FORBIDDEN")
	s.rani.Post(path+"/acknowledgement", body{"reply": " Siap. "}).OK().Is("status", "ACKNOWLEDGED").Is("reply", "Siap.")
	s.rani.Post(path+"/acknowledgement", body{"reply": "Lagi"}).Fails(409, "NOTE_ACKNOWLEDGED")
	s.operator.Get("/school/notes").OK().Is("items.0.reply", "Siap.")
}

// class makes an official class with n students, one assessment and one day of attendance.
func (s *school) class(name, homeroom string, n, value, present int) {
	s.app.T.Helper()
	class := s.admin.Post("/school/classes", body{"name": name, "homeroomId": homeroom}).OK().Str("id")
	day := time.Now().In(time.FixedZone("WIB", 7*3600)).Format(time.DateOnly)
	s.app.Exec(`insert into official_students (id, class_id, name, roll_number) select gen_random_uuid(), $1, 'NAMA-SISWA ' || i, i from generate_series(1, $2::int) i`, class, n)
	s.app.Exec(`with x as (insert into official_assessments (id, class_id, day, title, recorded_by) values (gen_random_uuid(), $1, $2, 'Ulangan', $3) returning id)
		insert into official_scores (assessment_id, student_id, value) select x.id, st.id, $4 from x, official_students st where st.class_id = $1`, class, day, homeroom, value)
	s.app.Exec(`insert into official_attendance (class_id, student_id, day, status, source, recorded_by)
		select $1, id, $2, case when roll_number <= $4 then 'H' else 'A' end, 'manual', $3 from official_students where class_id = $1`, class, day, homeroom, present)
}

func TestOverviewHidesSmallGroups(t *testing.T) {
	t.Parallel()
	s := open(t)
	s.class("5A", s.raniID, 5, 80, 4)
	s.class("5B", s.tonoID, 4, 10, 0)
	s.rani.Post("/school/submissions", s.submission(10, "EXAM", s.exam)).OK()
	s.rani.Get("/school/overview"+s.term()).Fails(403, "FORBIDDEN")
	got := s.admin.Get("/school/overview" + s.term()).OK()
	got.Is("grades.value", 80).Is("grades.hidden", 1).Is("grades.groups.0.value", 80).Is("grades.groups.0.grade", 5).Is("grades.groups.1.value", "").Is("grades.groups.1.students", "")
	got.Is("presence.value", 80).Is("presence.groups.1.value", "").Is("readiness.exams", 1).Is("readiness.blueprints", 1).Is("members", 4)
	if strings.Contains(string(got.Raw), "NAMA-SISWA") {
		t.Fatal("the overview names students")
	}
	s.app.Exec(`update schools set operator_sees_teachers = false`)
	closed := s.operator.Get("/school/overview"+s.term()).OK().Is("teachersHidden", true).Is("readiness.exams", 1).Is("grades.groups.0.teacher", "").Is("grades.groups.0.teacherId", "")
	if strings.Contains(string(closed.Raw), "Bu Rani") {
		t.Fatalf("%s", closed.Raw)
	}
	s.app.Exec(`update schools set operator_sees_teachers = true`)
	s.operator.Get("/school/overview"+s.term()).OK().Is("grades.groups.0.teacher", "Bu Rani")
}

func TestReports(t *testing.T) {
	t.Parallel()
	s := open(t)
	s.class("5A", s.raniID, 5, 81, 4)
	s.rani.Post("/school/submissions", s.submission(10, "EXAM", s.exam)).OK()
	draft := func(n int, title string) body {
		return body{"id": id(n), "academicYear": s.year, "semester": s.semester, "title": title, "note": ""}
	}
	path := "/school/reports/" + id(30)
	s.rani.Get("/school/reports").Fails(403, "FORBIDDEN")
	s.operator.Post("/school/reports", draft(30, "=Laporan")).OK().Is("lockedAt", "")
	s.stranger().Get(path).Fails(404, "REPORT_NOT_FOUND")
	s.operator.Get(path).OK().Is("figures.overview.grades.value", 81).Is("figures.submissions.0.title", "Naskah napas")
	s.operator.Get(path+"/export").Fails(409, "REPORT_NOT_LOCKED")
	s.operator.Do("PUT", path, body{"title": "=Laporan semester", "note": "Catatan", "version": 1}).OK().Is("version", 2)
	s.operator.Do("PUT", path, body{"title": "Lama", "note": "", "version": 1}).Fails(409, "VERSION_CONFLICT")
	s.operator.Post(path+"/lock", body{"title": "x", "note": "", "version": 2}).Fails(403, "FORBIDDEN")
	s.admin.Post(path+"/lock", body{"title": "=Laporan semester", "note": "Catatan", "version": 2}).OK().Is("figures.overview.grades.value", 81)

	s.app.Exec(`update official_scores set value = 1`)
	s.rani.Do("DELETE", "/school/submissions/"+id(10), nil).OK()
	s.operator.Get(path).OK().Is("figures.overview.grades.value", 81).Is("figures.submissions.0.title", "Naskah napas")
	s.admin.Do("PUT", path, body{"title": "Ubah", "note": "", "version": 3}).Fails(409, "REPORT_LOCKED")

	text := string(s.operator.Get(path + "/export?table=summary").OK().Raw)
	if !strings.HasPrefix(text, "\ufeff") || !strings.Contains(text, "Judul;'=Laporan semester\r\n") || !strings.Contains(text, "Rata-rata nilai;81\r\n") {
		t.Fatal(text)
	}
	book, err := excelize.OpenReader(bytes.NewReader(s.admin.Get(path + "/export").OK().Raw))
	if err != nil {
		t.Fatal(err)
	}
	defer book.Close()
	if sheets := book.GetSheetList(); len(sheets) != 5 {
		t.Fatal(sheets)
	}

	// During the grace period an admin still reads what was locked, and nothing else.
	s.admin.Post("/school/reports", draft(31, "Draf")).OK()
	s.app.Exec(`update subscriptions set active_until = now() - interval '1 day' where school_id is not null`)
	if n := s.admin.Get("/school/reports").OK().Len("items"); n != 1 {
		t.Fatalf("%d reports during the grace period", n)
	}
	s.admin.Get(path + "/export").OK()
	s.admin.Get("/school/reports/"+id(31)).Fails(404, "REPORT_NOT_FOUND")
	s.operator.Get(path).Fails(403, "SCHOOL_PLAN_REQUIRED")
	s.admin.Post("/school/reports", draft(32, "Draf")).Fails(403, "SCHOOL_PLAN_REQUIRED")
}

func TestLockedReportsFollowTheTeacherSetting(t *testing.T) {
	t.Parallel()
	s := open(t)
	s.app.Exec(`update schools set operator_sees_teachers = true`)
	path := "/school/reports/" + id(31)
	s.admin.Post("/school/reports", body{"id": id(31), "title": "Laporan", "note": "", "academicYear": s.year, "semester": s.semester}).OK()
	s.admin.Post(path+"/lock", body{"title": "Laporan", "note": "", "version": 1}).OK().Is("figures.overview.teachersHidden", false)
	s.operator.Get(path).OK().Is("figures.overview.teachersHidden", false)

	s.app.Exec(`update schools set operator_sees_teachers = false`)
	if n := s.operator.Get(path).OK().Is("figures.overview.teachersHidden", true).Len("figures.overview.teachers"); n != 0 {
		t.Fatalf("an operator still reads %d teachers", n)
	}
	if n := s.admin.Get(path).OK().Is("figures.overview.teachersHidden", false).Len("figures.overview.teachers"); n == 0 {
		t.Fatal("the admin lost the figures")
	}
}

func TestLibrary(t *testing.T) {
	t.Parallel()
	s := open(t)
	item := func(n int, kind, source string, rights bool) body {
		return body{"id": id(n), "kind": kind, "sourceId": source, "title": "Bahan napas", "description": "Untuk kelas 5", "rights": rights}
	}
	s.rani.Post("/school/library", item(40, "EXAM", s.exam, false)).Fails(422, "VALIDATION_FAILED")
	for i, kind := range []string{"EXAM", "LKPD", "MATERIAL"} {
		s.rani.Post("/school/library", item(40+i, kind, id(1+i), true)).OK().Is("mine", true)
	}
	s.stranger().Get("/school/library/"+id(40)).Fails(404, "LIBRARY_ITEM_NOT_FOUND")
	s.tono.Get("/school/library/"+id(40)).OK().Is("mine", false).Is("revocable", false).Is("content.exam.questions.0.answer", "Insang")
	for i, path := range []string{"/exams/", "/worksheets/", "/materials/"} {
		copied := s.tono.Post(fmt.Sprintf("/school/library/%s/copies", id(40+i)), nil).OK()
		s.tono.Get(path+copied.Str("id")).OK().Is("title", "Bahan napas")
		if r := s.rani.Get(path + copied.Str("id")); r.Status != 404 {
			t.Fatalf("the publisher opens the copy: %d", r.Status)
		}
	}
	if n := s.tono.Get("/media?kind=reading").OK().Len("items"); n != 1 {
		t.Fatalf("%d media came with the material", n)
	}
	s.rani.Get("/school/library/"+id(40)).OK().Is("copies", 1)
	s.tono.Do("DELETE", "/school/library/"+id(40), nil).Fails(403, "FORBIDDEN")
	s.admin.Do("DELETE", "/school/library/"+id(40), nil).OK()
	s.tono.Post("/school/library/"+id(40)+"/copies", nil).Fails(404, "LIBRARY_ITEM_NOT_FOUND")
	if n := s.tono.Get("/exams").OK().Len("items"); n != 1 {
		t.Fatal("revoking took a copy away")
	}
}

func TestSharedReflections(t *testing.T) {
	t.Parallel()
	s := open(t)
	subject := s.rani.Post("/subjects", body{"name": "IPAS"}).OK().Str("id")
	s.app.Exec(`with slot as (insert into schedule_slots (account_id, academic_year, semester, subject_id, class_name, weekday, start_minute, end_minute)
			select $1, $3, $4, $2, '5A', 1, 420 + n, 450 + n from generate_series(0, 1) n returning id, start_minute, end_minute)
		insert into teaching_logs (account_id, slot_id, day, class_name, subject, weekday, start_minute, end_minute, status, topic, reflection, share_reflection)
		select $1, id, (now() at time zone 'Asia/Jakarta')::date, '5A', 'IPAS', 1, start_minute, end_minute, 'TAUGHT', 'Napas',
			case when start_minute = 420 then 'TERBUKA' else 'TERTUTUP' end, start_minute = 420 from slot`, s.rani.ID, subject, s.year, s.semester)
	got := s.operator.Get("/school/lesson-records"+s.term()).OK().Is("items.0.reflection", "TERBUKA").Is("items.0.grade", 5)
	if strings.Contains(string(got.Raw), "TERTUTUP") {
		t.Fatal("a private reflection is visible")
	}
	s.rani.Get("/school/lesson-records"+s.term()).Fails(403, "FORBIDDEN")
	if n := s.stranger().Get("/school/lesson-records" + s.term()).OK().Len("items"); n != 0 {
		t.Fatal("another school reads the reflection")
	}
}
