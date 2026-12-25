package official_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/xuri/excelize/v2"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

type fixture struct {
	app           *apitest.App
	admin, guru   *apitest.Client
	member, class string
	today         time.Time
	draftVersion  int
}

// setup creates a paid school with one teacher and one class of three students.
func setup(t *testing.T) *fixture {
	t.Helper()
	app := apitest.New(t)
	f := &fixture{app: app, admin: app.PaidSchool("SD Uji", "admin@example.test")}
	f.guru = app.Join(f.admin, "Bu Guru", "guru@example.test", "TEACHER")
	f.member = f.guru.Get("/school").OK().Str("membershipId")
	f.class = f.newClass("5A", "")
	f.today = time.Now().In(time.FixedZone("WIB", 7*3600))
	return f
}

func (f *fixture) newClass(name, homeroom string) string {
	id := f.admin.Post("/school/classes", map[string]any{"name": name, "homeroomId": homeroom}).OK().Str("id")
	var roster []map[string]any
	for i, n := range []string{"Ani", "Budi", "Citra"} {
		roster = append(roster, map[string]any{"name": n, "rollNumber": i + 1})
	}
	f.admin.Post("/school/classes/"+id+"/students", map[string]any{"students": roster}).OK()
	return id
}

func (f *fixture) path(more string) string { return "/school/classes/" + f.class + more }
func (f *fixture) day() string             { return f.today.Format(time.DateOnly) }

func (f *fixture) lesson(class, teacher string, weekday, start, end int) map[string]any {
	return map[string]any{"classId": class, "teacherId": teacher, "weekday": weekday, "start": start, "end": end, "subject": "IPAS", "room": ""}
}

func (f *fixture) publish(lessons ...map[string]any) {
	f.app.T.Helper()
	f.draftVersion++
	f.admin.Do("PUT", "/school/timetable/draft", map[string]any{"version": f.draftVersion - 1, "daysOff": []string{}, "lessons": lessons}).OK()
	f.admin.Post("/school/timetable/publication", map[string]any{"version": f.draftVersion}).OK()
}

// allDay is live whenever the test runs, except in the last minute before midnight.
func (f *fixture) allDay() map[string]any {
	return f.lesson(f.class, f.member, int(f.today.Weekday()), 0, 1439)
}

func (f *fixture) cards() (cards, passes []string) {
	sheet := f.admin.Post(f.path("/cards"), map[string]any{}).OK()
	for i := range sheet.Len("cards") {
		cards = append(cards, sheet.Str(fmt.Sprintf("cards.%d.card", i)))
		passes = append(passes, sheet.Str(fmt.Sprintf("cards.%d.pass", i)))
	}
	return cards, passes
}

func (f *fixture) student(i int) string {
	return f.guru.Get(f.path("")).OK().Str(fmt.Sprintf("roster.%d.id", i))
}

func change(student, previous, status string) map[string]any {
	return map[string]any{"entries": []any{map[string]any{"studentId": student, "previous": previous, "status": status}}}
}

func TestClassAccessFollowsTheAssignment(t *testing.T) {
	t.Parallel()
	f := setup(t)
	f.guru.Get(f.path("")).Fails(404, "CLASS_NOT_FOUND")
	f.guru.Post("/school/classes", map[string]any{"name": "Liar"}).Fails(403, "FORBIDDEN")
	f.admin.Post("/school/classes", map[string]any{"name": "5a"}).Fails(422, "VALIDATION_FAILED")
	f.admin.Post(f.path("/students"), map[string]any{"students": []any{map[string]any{"name": "Dodi", "rollNumber": 1}}}).Fails(422, "VALIDATION_FAILED")

	assign := func(teacher string, version int) *apitest.Response {
		return f.admin.Do("PUT", f.path(""), map[string]any{"name": "5A", "homeroomId": teacher, "version": version})
	}
	assign("00000000-0000-4000-8000-000000000000", 1).Fails(422, "VALIDATION_FAILED")
	assign(f.member, 1).OK().Is("homeroomName", "Bu Guru")
	assign("", 1).Fails(409, "VERSION_CONFLICT")
	f.guru.Get(f.path("")).OK().Is("access", "full").Is("students", 3)
	score := map[string]any{"day": f.day(), "title": "Kuis 1", "scores": []any{map[string]any{"studentId": f.student(0), "value": 87.5}}}
	f.guru.Post(f.path("/assessments"), score).OK().Is("items.0.scores.0.value", 87.5)

	assign("", 2).OK()
	f.guru.Get(f.path("/assessments")).Fails(404, "CLASS_NOT_FOUND")
	f.admin.Get(f.path("/assessments")).OK().Is("items.0.title", "Kuis 1").Is("items.0.recordedBy", "Bu Guru")

	assign(f.member, 3).OK()
	f.admin.Do("DELETE", "/school/members/"+f.member, nil).OK()
	f.admin.Get(f.path("")).OK().Is("homeroomId", "")
	f.guru.Get(f.path("")).Fails(404, "SCHOOL_NOT_FOUND")
}

func TestLessonOnlyTeacherSeesAttendanceForToday(t *testing.T) {
	t.Parallel()
	f := setup(t)
	f.publish(f.lesson(f.class, f.member, (int(f.today.Weekday())+1)%7, 420, 480))
	f.guru.Get("/school/classes").OK().Is("items.0.access", "attendance")
	f.guru.Get(f.path("/assessments")).Fails(403, "FORBIDDEN")
	f.guru.Get(f.path("/journals")).Fails(403, "FORBIDDEN")
	f.guru.Post(f.path("/journals"), map[string]any{"day": f.day(), "title": "x", "note": "x"}).Fails(403, "FORBIDDEN")
	yesterday := f.today.AddDate(0, 0, -1).Format(time.DateOnly)
	f.guru.Get(f.path("/attendance?day="+yesterday)).Fails(403, "ATTENDANCE_TODAY_ONLY")
	f.guru.Do("PUT", f.path("/attendance/"+yesterday), change(f.student(0), "", "S")).Fails(403, "ATTENDANCE_TODAY_ONLY")

	// Outside the lesson, manual entry works while scanning and the QR stay closed.
	f.guru.Do("PUT", f.path("/attendance/"+f.day()), change(f.student(0), "", "S")).OK().Is("marks.0.status", "S").Is("live", "")
	cards, _ := f.cards()
	f.guru.Post(f.path("/attendance/scans"), map[string]any{"card": cards[1]}).Fails(403, "LESSON_NOT_ACTIVE")
	f.guru.Post(f.path("/attendance/session"), nil).Fails(403, "LESSON_NOT_ACTIVE")
}

func TestScanAndSessionQR(t *testing.T) {
	t.Parallel()
	f := setup(t)
	cards, passes := f.cards()
	f.publish(f.allDay())
	f.guru.Do("PUT", f.path("/attendance/"+f.day()), change(f.student(2), "", "I")).OK().Is("live.subject", "IPAS")

	scan := func(code string) *apitest.Response {
		return f.guru.Post(f.path("/attendance/scans"), map[string]any{"card": code})
	}
	scan(cards[0]).OK().Is("status", "present").Is("name", "Ani")
	scan("ILK:"+cards[0]).OK().Is("status", "already_present")
	scan(cards[2]).OK().Is("status", "manual_kept")
	scan(passes[1]).Fails(404, "ATTENDANCE_CODE_UNKNOWN")
	f.admin.Post(f.path("/attendance/scans"), map[string]any{"card": cards[0]}).Fails(403, "FORBIDDEN")

	student := f.app.Guru()
	claim := func(session, pass string) *apitest.Response {
		return student.Post("/attendance/claims", map[string]any{"session": session, "pass": pass})
	}
	old := f.guru.Post(f.path("/attendance/session"), nil).OK().Str("token")
	token := f.guru.Post(f.path("/attendance/session"), nil).OK().Str("token")
	claim(old, passes[1]).Fails(410, "ATTENDANCE_SESSION_CLOSED")
	claim(token, cards[1]).Fails(404, "ATTENDANCE_CODE_UNKNOWN")

	var wg sync.WaitGroup
	for range 4 {
		wg.Go(func() {
			if r, err := student.Try("POST", "/attendance/claims", map[string]any{"session": token, "pass": strings.ToLower(passes[1])}); err != nil || r.Status != 200 {
				t.Errorf("claim failed: %v %s", err, r.Raw)
			}
		})
	}
	wg.Wait()
	claim(token, passes[2]).OK().Is("status", "manual_kept")
	if n := f.app.Count(`select count(*) from official_attendance`); n != 3 {
		t.Fatalf("%d marks for three students", n)
	}
	f.app.Exec(`update attendance_sessions set expires_at = now()`)
	claim(token, passes[1]).Fails(410, "ATTENDANCE_SESSION_CLOSED")

	token = f.guru.Post(f.path("/attendance/session"), nil).OK().Str("token")
	f.guru.Do("DELETE", f.path("/attendance/session"), nil).OK()
	claim(token, passes[1]).Fails(410, "ATTENDANCE_SESSION_CLOSED")
	if n := f.app.Count(`select count(*) from attendance_sessions where expires_at > now() + interval '5 minutes'`); n != 0 {
		t.Fatal("a session outlives five minutes")
	}
}

func TestSessionEndsWithRepublishAndRevokedRights(t *testing.T) {
	t.Parallel()
	f := setup(t)
	_, passes := f.cards()
	open := func() string { return f.guru.Post(f.path("/attendance/session"), nil).OK().Str("token") }
	refused := func(token string) {
		t.Helper()
		f.app.Guru().Post("/attendance/claims", map[string]any{"session": token, "pass": passes[0]}).Fails(410, "ATTENDANCE_SESSION_CLOSED")
	}
	f.publish(f.allDay())
	token := open()
	f.publish(f.allDay())
	refused(token)

	token = open()
	f.app.Exec(`update subscriptions set active_until = now() - interval '1 minute'`)
	refused(token)
	f.app.Exec(`update subscriptions set active_until = now() + interval '1 day'`)

	token = open()
	f.admin.Do("DELETE", "/school/members/"+f.member, nil).OK()
	refused(token)
}

func TestManualAttendanceConflicts(t *testing.T) {
	t.Parallel()
	f := setup(t)
	f.admin.Do("PUT", f.path(""), map[string]any{"name": "5A", "homeroomId": f.member, "version": 1}).OK()
	at := f.path("/attendance/" + f.day())
	f.guru.Do("PUT", at, change(f.student(0), "", "A")).OK()
	f.guru.Do("PUT", at, change(f.student(0), "", "A")).OK()
	f.guru.Do("PUT", at, change(f.student(0), "", "H")).Fails(409, "VERSION_CONFLICT")
	f.guru.Do("PUT", at, change(f.student(0), "A", "H")).OK().Is("marks.0.status", "H")
	if n := f.guru.Do("PUT", at, change(f.student(0), "H", "")).OK().Len("marks"); n != 0 {
		t.Fatalf("%d marks after clearing", n)
	}
	f.guru.Do("PUT", f.path("/attendance/2001-01-01"), change(f.student(0), "", "H")).Fails(422, "VALIDATION_FAILED")
	f.guru.Do("PUT", at, change("00000000-0000-4000-8000-000000000000", "", "H")).Fails(422, "VALIDATION_FAILED")
}

func TestTimetableConflictsAndDrafts(t *testing.T) {
	t.Parallel()
	f := setup(t)
	other := f.newClass("4A", "")
	draft := func(version int, daysOff []string, lessons ...map[string]any) *apitest.Response {
		return f.admin.Do("PUT", "/school/timetable/draft", map[string]any{"version": version, "daysOff": append([]string{}, daysOff...), "lessons": append([]map[string]any{}, lessons...)})
	}
	draft(0, nil, f.lesson(f.class, f.member, 1, 420, 480), f.lesson(other, f.member, 1, 450, 510)).OK().
		Is("version", 1).Is("conflicts.0.kind", "teacher").Is("changed", true)
	f.admin.Post("/school/timetable/publication", map[string]any{"version": 1}).Fails(409, "TIMETABLE_CONFLICT")
	f.admin.Get("/school").OK().Is("timezone", "Asia/Jakarta")
	draft(0, nil).Fails(409, "VERSION_CONFLICT")
	f.guru.Get("/school/timetable").OK().Is("publishedVersion", 0)
	f.guru.Get("/school/timetable/draft").Fails(403, "FORBIDDEN")

	// Back-to-back lessons are fine, and the same room at the same time is not.
	second := f.app.Join(f.admin, "Pak Dua", "dua@example.test", "TEACHER")
	two := second.Get("/school").OK().Str("membershipId")
	a, b := f.lesson(f.class, f.member, 1, 420, 480), f.lesson(other, two, 1, 420, 480)
	a["room"], b["room"] = "Lab IPA", "lab  ipa"
	draft(1, nil, a, b).OK().Is("conflicts.0.kind", "room")
	b["start"], b["end"] = 480, 540
	draft(2, []string{f.day(), f.day()}, a, b).OK()
	f.admin.Post("/school/timetable/publication", map[string]any{"version": 3}).OK().Is("changed", false).Is("publishedVersion", 1)
	if n := f.guru.Get("/school/timetable").OK().Is("daysOff.0", f.day()).Len("lessons"); n != 1 {
		t.Fatalf("a teacher sees %d lessons", n)
	}
	if n := f.admin.Get("/school/timetable").OK().Len("lessons"); n != 2 {
		t.Fatalf("staff see %d lessons", n)
	}
	draft(3, []string{"2001-01-01"}).Fails(422, "VALIDATION_FAILED")

	f.admin.Do("DELETE", "/school/members/"+two, nil).OK()
	f.admin.Get("/school/timetable/draft").OK().Is("lessons.1.valid", false)
	f.admin.Post("/school/timetable/publication", map[string]any{"version": 3}).Fails(409, "TIMETABLE_TEACHER_GONE")

	f.admin.Do("PUT", "/school/timetable/draft", map[string]any{"version": 3, "timezone": "Asia/Jayapura", "daysOff": []string{}, "lessons": []any{}}).OK().Is("timezone", "Asia/Jayapura")
	f.admin.Get("/school").OK().Is("timezone", "Asia/Jayapura")
}

func TestDayOffClosesScanning(t *testing.T) {
	t.Parallel()
	f := setup(t)
	f.admin.Do("PUT", "/school/timetable/draft", map[string]any{"version": 0, "daysOff": []string{f.day()}, "lessons": []any{f.allDay()}}).OK()
	f.admin.Post("/school/timetable/publication", map[string]any{"version": 1}).OK()
	f.guru.Post(f.path("/attendance/session"), nil).Fails(403, "LESSON_NOT_ACTIVE")
}

func TestReplacedCardStopsWorking(t *testing.T) {
	t.Parallel()
	f := setup(t)
	cards, _ := f.cards()
	again, _ := f.cards()
	if cards[0] != again[0] {
		t.Fatal("printing again must keep the cards students already have")
	}
	f.publish(f.allDay())
	f.admin.Post(f.path("/cards"), map[string]any{"replaceStudentId": f.student(0)}).OK()
	f.guru.Post(f.path("/attendance/scans"), map[string]any{"card": cards[0]}).Fails(404, "ATTENDANCE_CODE_UNKNOWN")
	f.guru.Post(f.path("/attendance/scans"), map[string]any{"card": cards[1]}).OK()
	f.guru.Post(f.path("/cards"), map[string]any{}).Fails(403, "FORBIDDEN")
}

func TestOtherSchoolCannotReachOfficialData(t *testing.T) {
	t.Parallel()
	f := setup(t)
	rival := f.app.PaidSchool("SD Lain", "lain@example.test")
	for _, path := range []string{"", "/attendance", "/assessments", "/journals"} {
		rival.Get(f.path(path)).Fails(404, "CLASS_NOT_FOUND")
	}
	rival.Post(f.path("/cards"), map[string]any{}).Fails(404, "CLASS_NOT_FOUND")
	rival.Do("PUT", "/school/timetable/draft", map[string]any{"version": 0, "daysOff": []string{}, "lessons": []any{f.allDay()}}).Fails(422, "VALIDATION_FAILED")
	if strings.Contains(string(rival.Get("/school/archive?format=json").OK().Raw), "Ani") {
		t.Fatal("the archive leaks another school")
	}
}

func TestRecordsKeepHistory(t *testing.T) {
	t.Parallel()
	f := setup(t)
	f.admin.Do("PUT", f.path(""), map[string]any{"name": "5A", "homeroomId": f.member, "version": 1}).OK()
	ani, budi := f.student(0), f.student(1)
	body := func(version int, scores ...any) map[string]any {
		return map[string]any{"day": f.day(), "title": "Kuis", "version": version, "scores": scores}
	}
	score := func(id string, v float64) map[string]any { return map[string]any{"studentId": id, "value": v} }
	created := body(0, score(ani, 80), score(budi, 90))
	delete(created, "version")
	id := f.guru.Post(f.path("/assessments"), created).OK().Str("items.0.id")
	f.guru.Post(f.path("/assessments"), created).Fails(422, "VALIDATION_FAILED")
	f.admin.Do("PUT", f.path("/students/"+budi), map[string]any{"name": "Budi", "rollNumber": 2, "active": false}).OK()
	f.guru.Do("PUT", f.path("/assessments/"+id), body(1, score(budi, 10))).Fails(422, "VALIDATION_FAILED")
	f.guru.Do("PUT", f.path("/assessments/"+id), body(1, score(ani, 80.125))).Fails(422, "VALIDATION_FAILED")
	if n := f.guru.Do("PUT", f.path("/assessments/"+id), body(1, score(ani, 85))).OK().Is("items.0.version", 2).Len("items.0.scores"); n != 2 {
		t.Fatal("the score of a student who left was lost")
	}
	f.guru.Do("PUT", f.path("/assessments/"+id), body(1, score(ani, 85))).Fails(409, "VERSION_CONFLICT")

	journal := map[string]any{"day": f.day(), "title": "Daur air", "note": "=1+1"}
	f.guru.Post(f.path("/journals"), journal).OK().Is("items.0.note", "=1+1")
	f.guru.Post(f.path("/journals"), journal).Fails(422, "VALIDATION_FAILED")
}

func TestArchive(t *testing.T) {
	t.Parallel()
	f := setup(t)
	f.admin.Do("PUT", f.path(""), map[string]any{"name": "5A", "homeroomId": f.member, "version": 1}).OK()
	cards, passes := f.cards()
	f.guru.Do("PUT", f.path("/attendance/"+f.day()), change(f.student(0), "", "S")).OK()
	f.guru.Post(f.path("/journals"), map[string]any{"day": f.day(), "title": "Daur air", "note": "=1+1"}).OK()
	f.guru.Get("/school/archive").Fails(403, "FORBIDDEN")

	f.app.Exec(`update subscriptions set active_until = now() - interval '1 day'`)
	f.admin.Get("/school/classes").Fails(403, "SCHOOL_PLAN_REQUIRED")
	raw := f.admin.Get("/school/archive?format=json").OK().Raw
	for _, private := range []string{cards[0], passes[0], strings.ToLower(passes[0]), "example.test", "password"} {
		if bytes.Contains(raw, []byte(private)) {
			t.Fatalf("the archive contains %q", private)
		}
	}
	var a struct {
		Version int
		Classes []struct{ Attendance []struct{ Status string } }
	}
	if err := json.Unmarshal(raw, &a); err != nil || a.Version != 2 || a.Classes[0].Attendance[0].Status != "S" {
		t.Fatalf("unexpected archive %s", raw)
	}
	book, err := excelize.OpenReader(bytes.NewReader(f.admin.Get("/school/archive?format=xlsx").OK().Raw))
	if err != nil {
		t.Fatal(err)
	}
	if got := strings.Join(book.GetSheetList(), ","); got != "Kelas,Siswa,Nilai,Presensi,Jurnal" {
		t.Fatalf("sheets %s", got)
	}
	if v, _ := book.GetCellValue("Presensi", "F2"); v != "Sakit" {
		t.Fatalf("attendance cell %q", v)
	}
	if formula, _ := book.GetCellFormula("Jurnal", "E2"); formula != "" {
		t.Fatalf("a note became the formula %q", formula)
	}
	f.app.Exec(`update subscriptions set active_until = now() - interval '8 days'`)
	f.admin.Get("/school/archive").Fails(403, "SCHOOL_PLAN_REQUIRED")
}
