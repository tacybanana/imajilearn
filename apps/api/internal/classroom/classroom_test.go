package classroom_test

import (
	"bytes"
	"crypto/rand"
	"fmt"
	"testing"
	"time"

	"github.com/xuri/excelize/v2"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
	"github.com/tacybanana/imajilearn/apps/api/internal/testdb"
)

func TestMain(m *testing.M) { testdb.Main(m) }

func uuid() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	b[6], b[8] = b[6]&0x0f|0x40, b[8]&0x3f|0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:])
}

type fixture struct {
	app            *apitest.App
	guru           *apitest.Client
	class, subject string
	students       []string
	version        int
	now            time.Time
	year, semester int
}

func setup(t *testing.T) *fixture {
	t.Helper()
	app := apitest.New(t)
	f := &fixture{app: app, guru: app.PaidGuru("Bu Guru", "guru@example.test"), now: time.Now().In(time.FixedZone("WIB", 7*3600))}
	f.year, f.semester = f.now.Year(), 1
	if f.now.Month() < time.July {
		f.year, f.semester = f.year-1, 2
	}
	f.subject = f.guru.Post("/subjects", map[string]any{"name": "IPAS"}).OK().Str("id")
	f.class = f.guru.Post("/classrooms", map[string]any{"name": " 5  A ", "grade": 5, "academicYear": f.year}).OK().Is("name", "5 A").Str("id")
	var roster []map[string]any
	for i, name := range []string{"Ani", "Budi", "Citra"} {
		roster = append(roster, map[string]any{"name": name, "rollNumber": i + 1, "nisn": nil})
	}
	r := f.guru.Post(f.path("/students"), map[string]any{"version": 1, "students": roster}).OK()
	f.version = 2
	for i := range roster {
		f.students = append(f.students, r.Str(fmt.Sprintf("students.%d.id", i)))
	}
	return f
}

func (f *fixture) path(more string) string { return "/classrooms/" + f.class + more }
func (f *fixture) day() string             { return f.now.Format(time.DateOnly) }
func (f *fixture) book(more string) string {
	return f.path(fmt.Sprintf("/gradebooks/%d/%s%s", f.semester, f.subject, more))
}

func (f *fixture) column(kind string) string {
	f.app.T.Helper()
	id := uuid()
	f.guru.Post(f.book("/assessments"), column(id, kind, f.day())).OK()
	return id
}

func column(id, kind, day string) map[string]any {
	return map[string]any{"id": id, "kind": kind, "title": kind, "objective": "membaca peta", "maxScore": 100, "day": day, "documentId": nil}
}

func score(student string, value, remedial any) map[string]any {
	return map[string]any{"studentId": student, "score": value, "remedial": remedial, "excused": false}
}

func (f *fixture) save(assessment string, version int, scores ...any) *apitest.Response {
	return f.guru.Do("PUT", f.book("/assessments/"+assessment+"/scores"), map[string]any{"version": version, "scores": append([]any{}, scores...)})
}

// slot starts at the first minute and is on today's weekday, or on Monday when today is a Sunday.
func (f *fixture) slot(more map[string]any) map[string]any {
	weekday := int(f.now.Weekday())
	if weekday == 0 {
		weekday = 1
	}
	body := map[string]any{"academicYear": f.year, "semester": f.semester, "subjectId": f.subject, "className": "5A", "classroomId": f.class, "weekday": weekday, "start": 420, "end": 480}
	for k, v := range more {
		body[k] = v
	}
	return body
}

func TestAnotherTeacherSeesNothing(t *testing.T) {
	t.Parallel()
	f := setup(t)
	column1 := f.column("PTS")
	slot := f.guru.Post("/schedule/slots", f.slot(nil)).OK().Str("id")
	note := uuid()
	f.guru.Post(f.path("/notes"), map[string]any{"id": note, "studentId": f.students[0], "day": f.day(), "category": "POSITIF", "dimension": nil, "level": nil, "text": "Rajin", "shareable": true}).OK()
	other := f.app.PaidGuru("Lain", "lain@example.test")

	for _, path := range []string{"", "/attendance?semester=1", "/attendance/" + f.day(), "/notes", "/notes/recap", "/gradebooks/1", "/gradebooks/1/export"} {
		other.Get(f.path(path)).Fails(404, "CLASSROOM_NOT_FOUND")
	}
	other.Get(f.book("")).Fails(404, "CLASSROOM_NOT_FOUND")
	other.Do("PUT", f.book("/assessments/"+column1+"/scores"), map[string]any{"version": 1, "scores": []any{}}).Fails(404, "CLASSROOM_NOT_FOUND")
	other.Do("DELETE", f.path("?version=2"), nil).Fails(404, "CLASSROOM_NOT_FOUND")
	other.Do("DELETE", f.path("/notes/"+note+"?version=1"), nil).Fails(404, "CLASSROOM_NOT_FOUND")
	other.Do("DELETE", "/subjects/"+f.subject, nil).Fails(404, "SUBJECT_NOT_FOUND")
	other.Get("/schedule/slots/"+slot+"/sessions/"+f.day()).Fails(404, "SCHEDULE_NOT_FOUND")
	other.Do("DELETE", "/schedule/slots/"+slot+"?version=1", nil).Fails(404, "SCHEDULE_NOT_FOUND")
	if n := other.Get("/classrooms").OK().Len("items") + other.Get("/subjects").OK().Len("items") + other.Get("/journal?month="+f.day()[:7]).OK().Len("missing"); n != 0 {
		t.Fatalf("%d foreign rows listed", n)
	}

	// Borrowing another teacher's class or subject for an own slot fails the same way.
	mine := other.Post("/subjects", map[string]any{"name": "IPAS"}).OK().Str("id")
	other.Post("/schedule/slots", f.slot(map[string]any{"subjectId": mine})).Fails(404, "CLASSROOM_NOT_FOUND")
	other.Post("/schedule/slots", f.slot(map[string]any{"classroomId": nil})).Fails(404, "SUBJECT_NOT_FOUND")
	f.app.Guru().Get("/classrooms").Fails(401, "UNAUTHENTICATED")
}

func TestReadingStaysOpenAfterThePlanEnds(t *testing.T) {
	t.Parallel()
	f := setup(t)
	id := f.column("PTS")
	f.app.Exec(`update subscriptions set active_until = now() - interval '1 day'`)
	f.guru.Get(f.path("")).OK().Is("students.0.name", "Ani")
	f.guru.Get(f.book("")).OK().Is("assessments.0.id", id)
	if r := f.guru.Get(f.book("/export")).OK(); len(r.Raw) == 0 {
		t.Fatal("empty export")
	}
	f.guru.Post("/classrooms", map[string]any{"name": "6A", "grade": 6, "academicYear": f.year}).Fails(403, "PLAN_REQUIRED")
	f.save(id, 1).Fails(403, "PLAN_REQUIRED")
}

func TestRosterRules(t *testing.T) {
	t.Parallel()
	f := setup(t)
	f.guru.Post("/classrooms", map[string]any{"name": "5 a", "grade": 5, "academicYear": f.year}).Fails(422, "VALIDATION_FAILED")
	add := func(version, roll int, nisn any) *apitest.Response {
		return f.guru.Post(f.path("/students"), map[string]any{"version": version, "students": []any{map[string]any{"name": "Dodi", "rollNumber": roll, "nisn": nisn}}})
	}
	add(2, 1, nil).Fails(422, "VALIDATION_FAILED")
	add(2, 4, "123").Fails(422, "VALIDATION_FAILED")
	add(1, 4, nil).Fails(409, "VERSION_CONFLICT")
	add(2, 4, "0012345678").OK().Is("students.3.nisn", "0012345678").Is("version", 3)

	order := []any{}
	for i, id := range f.students {
		order = append(order, map[string]any{"studentId": id, "rollNumber": 3 - i})
	}
	f.guru.Do("PUT", f.path("/roll-numbers"), map[string]any{"version": 3, "order": order}).Fails(422, "VALIDATION_FAILED")
	dodi := f.guru.Get(f.path("")).Str("students.3.id")
	f.guru.Do("DELETE", f.path("/students/"+dodi+"?version=3"), nil).OK().Is("studentCount", 3)
	f.guru.Do("PUT", f.path("/roll-numbers"), map[string]any{"version": 4, "order": order}).OK().Is("students.0.name", "Citra").Is("students.2.name", "Ani")

	id := f.column("PTS")
	f.save(id, 1, score(f.students[0], 80, nil)).OK()
	f.guru.Do("DELETE", f.path("/students/"+f.students[0]+"?version=5"), nil).Fails(409, "STUDENT_HAS_RECORDS")
	f.guru.Do("PUT", f.path("/students/"+f.students[0]), map[string]any{"version": 5, "name": "Ani", "rollNumber": 3, "nisn": nil, "leftOn": f.day()}).OK().Is("students.2.leftOn", f.day())

	f.guru.Do("DELETE", "/subjects/"+f.subject, nil).Fails(409, "SUBJECT_IN_USE")
	slot := f.guru.Post("/schedule/slots", f.slot(nil)).OK().Str("id")
	f.guru.Do("DELETE", f.path("?version=6"), nil).Fails(409, "CLASSROOM_IN_USE")
	f.guru.Do("DELETE", "/schedule/slots/"+slot+"?version=1", nil).OK()
	f.guru.Do("DELETE", f.path("?version=6"), nil).OK()
	if n := f.app.Count(`select (select count(*) from students) + (select count(*) from scores) + (select count(*) from gradebooks)`); n != 0 {
		t.Fatalf("%d rows left behind", n)
	}
}

func TestGradebook(t *testing.T) {
	t.Parallel()
	f := setup(t)
	f.guru.Get(f.book("")).OK().Is("version", 0).Is("settings.kktp", 75).Is("grades.0.status", "BELUM_ADA_NILAI")

	unit, day := uuid(), f.day()
	noGoal := column(unit, "SUMATIF_LM", day)
	noGoal["objective"] = " "
	f.guru.Post(f.book("/assessments"), noGoal).Fails(422, "VALIDATION_FAILED")
	f.guru.Post(f.book("/assessments"), column(unit, "SUMATIF_LM", day)).OK()
	if n := f.guru.Post(f.book("/assessments"), column(unit, "SUMATIF_LM", day)).OK().Len("assessments"); n != 1 {
		t.Fatalf("a retried request made %d columns", n)
	}
	midterm := f.column("PTS")
	f.guru.Post(f.book("/assessments"), column(uuid(), "PTS", day)).Fails(422, "VALIDATION_FAILED")

	f.save(unit, 1, score(f.students[0], 60, 95), score(f.students[1], 87.5, nil)).OK().
		Is("grades.0.rounded", 75).Is("grades.1.rounded", 88).Is("grades.2.rounded", "").Is("stats.count", 2)
	f.save(unit, 1, score(f.students[0], 10, nil)).Fails(409, "VERSION_CONFLICT")
	for _, bad := range []map[string]any{score(f.students[0], 101, nil), score(f.students[0], 1.234, nil), score(f.students[0], nil, 80), score(f.students[0], -1, nil)} {
		f.save(unit, 2, bad).Fails(422, "VALIDATION_FAILED")
	}
	f.save(unit, 2, score(uuid(), 80, nil)).Fails(404, "STUDENT_NOT_FOUND")

	// A preview computes the typed values and stores nothing.
	draft := map[string]any{"drafts": []any{map[string]any{"assessmentId": midterm, "scores": []any{score(f.students[0], 100, nil)}}}}
	f.guru.Post(f.book("/preview"), draft).OK().Is("grades.0.rounded", 82)
	weights := map[string]any{"FORMATIF": 0, "TUGAS_LKPD": 0, "SUMATIF_LM": 50, "PTS": 50, "PAS": 0}
	draft["settings"] = map[string]any{"kktp": 90, "enrichmentMin": nil, "remedialCapped": false, "weights": weights}
	f.guru.Post(f.book("/preview"), draft).OK().Is("grades.0.rounded", 98).Is("settings.kktp", 90)
	weights["PAS"] = 1
	f.guru.Post(f.book("/preview"), draft).Fails(422, "VALIDATION_FAILED")
	f.guru.Get(f.book("")).OK().Is("grades.0.rounded", 75).Is("settings.kktp", 75)

	settings := func(version, task, enrichment int) *apitest.Response {
		return f.guru.Do("PUT", f.book("/settings"), map[string]any{"version": version, "kktp": 80, "enrichmentMin": enrichment, "remedialCapped": false,
			"weights": map[string]any{"FORMATIF": 0, "TUGAS_LKPD": task, "SUMATIF_LM": 50, "PTS": 20, "PAS": 20}})
	}
	settings(0, 20, 95).Fails(422, "VALIDATION_FAILED")
	settings(0, 10, 80).OK().Is("settings.enrichmentMin", "").Is("grades.0.rounded", 95).Is("version", 1)
	settings(0, 10, 95).Fails(409, "VERSION_CONFLICT")

	describe := func(version int, text string) *apitest.Response {
		return f.guru.Do("PUT", f.book("/descriptions/"+f.students[0]), map[string]any{"version": version, "text": text})
	}
	describe(0, "Sangat teliti.").OK().Is("grades.0.description", "Sangat teliti.").Is("grades.0.descriptionVersion", 1)
	describe(0, "Lain").Fails(409, "VERSION_CONFLICT")
	describe(1, "").OK().Is("grades.0.description", "Menunjukkan penguasaan yang baik dalam membaca peta.").Is("grades.0.descriptionVersion", 0)

	lower := column(unit, "SUMATIF_LM", day)
	lower["maxScore"], lower["version"] = 90, 2
	delete(lower, "id")
	f.guru.Do("PUT", f.book("/assessments/"+unit), lower).Fails(422, "VALIDATION_FAILED")
	f.guru.Do("DELETE", f.book("/assessments/"+unit+"?version=2"), nil).OK().Is("stats.count", 0)
}

func TestGradeWorkbook(t *testing.T) {
	t.Parallel()
	f := setup(t)
	unit := f.column("SUMATIF_LM")
	f.save(unit, 1, score(f.students[0], 92, nil), map[string]any{"studentId": f.students[1], "score": nil, "remedial": nil, "excused": true}).OK()
	f.guru.Do("PUT", f.path("/attendance/"+f.day()), map[string]any{"version": 0, "marks": []any{map[string]any{"studentId": f.students[0], "status": "S", "note": ""}}}).OK()
	r := f.guru.Get(f.path(fmt.Sprintf("/gradebooks/%d/export", f.semester))).OK()
	if want := fmt.Sprintf(`attachment; filename="Nilai_5_A_S%d_%d.xlsx"`, f.semester, f.year); r.Header.Get("Content-Disposition") != want {
		t.Fatal(r.Header.Get("Content-Disposition"))
	}
	book, err := excelize.OpenReader(bytes.NewReader(r.Raw))
	if err != nil {
		t.Fatal(err)
	}
	for at, want := range map[[2]string]string{
		{"Rekap Nilai", "D2"}: "92", {"Rekap Nilai", "E2"}: "Pengayaan", {"Rekap Nilai", "D3"}: "",
		{"Siap e-Rapor", "F2"}: "1", {"Siap e-Rapor", "F3"}: "0", {"IPAS", "D3"}: "Berhalangan",
	} {
		if got, _ := book.GetCellValue(at[0], at[1]); got != want {
			t.Errorf("%v = %q, want %q", at, got, want)
		}
	}
}

func TestSchedule(t *testing.T) {
	t.Parallel()
	f := setup(t)
	id := f.guru.Post("/schedule/slots", f.slot(nil)).OK().Is("subject", "IPAS").Str("id")
	f.guru.Post("/schedule/slots", f.slot(map[string]any{"start": 479, "end": 500})).Fails(422, "VALIDATION_FAILED")
	f.guru.Post("/schedule/slots", f.slot(map[string]any{"start": 500, "end": 500})).Fails(422, "VALIDATION_FAILED")
	f.guru.Post("/schedule/slots", f.slot(map[string]any{"start": 480, "end": 500, "weekday": 0})).Fails(422, "VALIDATION_FAILED")
	f.guru.Post("/schedule/slots", f.slot(map[string]any{"academicYear": f.year - 1})).Fails(422, "VALIDATION_FAILED")
	next := f.slot(map[string]any{"start": 480, "end": 540, "newSubject": "Seni"})
	f.guru.Post("/schedule/slots", next).Fails(422, "VALIDATION_FAILED")
	delete(next, "subjectId")
	f.guru.Post("/schedule/slots", next).OK().Is("subject", "Seni")

	move := f.slot(map[string]any{"start": 430, "version": 1})
	delete(move, "academicYear")
	delete(move, "semester")
	f.guru.Do("PUT", "/schedule/slots/"+id, move).OK().Is("start", 430).Is("version", 2)
	f.guru.Do("PUT", "/schedule/slots/"+id, move).Fails(409, "VERSION_CONFLICT")
	if n := f.guru.Get(fmt.Sprintf("/schedule?year=%d&semester=%d", f.year, f.semester)).OK().Len("items"); n != 2 {
		t.Fatalf("%d slots", n)
	}
}

func TestAttendance(t *testing.T) {
	t.Parallel()
	f := setup(t)
	put := func(day string, version int, marks ...any) *apitest.Response {
		return f.guru.Do("PUT", f.path("/attendance/"+day), map[string]any{"version": version, "marks": append([]any{}, marks...)})
	}
	mark := func(i int, status string) map[string]any {
		return map[string]any{"studentId": f.students[i], "status": status, "note": " sakit  gigi "}
	}
	day := f.day()
	f.guru.Get(f.path("/attendance/"+day)).OK().Is("version", 0).Is("marks.0.status", "H")
	put(day, 0, mark(0, "A")).OK().Is("version", 1).Is("marks.0.note", "sakit gigi").Is("marks.1.status", "H")
	put(day, 0, mark(0, "S")).Fails(409, "VERSION_CONFLICT")
	put(day, 1, mark(0, "S"), mark(0, "I")).Fails(422, "VALIDATION_FAILED")
	put(day, 1, map[string]any{"studentId": uuid(), "status": "H", "note": ""}).Fails(404, "STUDENT_NOT_FOUND")
	put(f.now.AddDate(0, 0, 1).Format(time.DateOnly), 0).Fails(422, "DATE_IN_FUTURE")
	put(f.now.AddDate(-1, 0, 0).Format(time.DateOnly), 0).Fails(422, "DATE_OUTSIDE_YEAR")

	f.guru.Get(f.path("/attendance?month="+day[:7]+"&threshold=1")).OK().Is("recordedDays", 1).Is("students.0.A", 1).Is("students.0.presentRate", 0).
		Is("averageRate", 66.67).Is("attention.0.name", "Ani").Is("attention.0.absences", 1)
	f.guru.Get(f.path("/attendance")).Fails(422, "VALIDATION_FAILED")

	// The day a student leaves is the first day without them, and their marks from that day stop counting.
	f.guru.Do("PUT", f.path("/students/"+f.students[0]), map[string]any{"version": f.version, "name": "Ani", "rollNumber": 1, "nisn": nil, "leftOn": day}).OK()
	put(day, 1, mark(0, "H")).Fails(422, "STUDENT_LEFT")
	f.guru.Get(f.path("/attendance?month="+day[:7])).OK().Is("students.0.days", 0).Is("averageRate", 100)
}

func TestSessionAndJournal(t *testing.T) {
	t.Parallel()
	f := setup(t)
	if f.now.Weekday() == time.Sunday {
		t.Skip("a personal timetable has no Sunday")
	}
	slot := f.guru.Post("/schedule/slots", f.slot(nil)).OK().Str("id")
	path, month := "/schedule/slots/"+slot+"/sessions/", f.day()[:7]
	log := func(version int, status, reason string) map[string]any {
		return map[string]any{"version": version, "status": status, "reason": reason, "topic": "Peta", "implementation": "", "reflection": "Lancar", "shareReflection": false, "materialId": nil, "worksheetId": nil, "examId": nil}
	}
	save := func(day string, log map[string]any, sheet any) *apitest.Response {
		body := map[string]any{"log": log}
		if sheet != nil {
			body["attendance"] = sheet
		}
		return f.guru.Do("PUT", path+day, body)
	}
	sheet := func(version int, status string) map[string]any {
		return map[string]any{"version": version, "marks": []any{map[string]any{"studentId": f.students[0], "status": status, "note": ""}}}
	}

	f.guru.Get(path+f.day()).OK().Is("log", "").Is("sheet.version", 0).Is("classroom.name", "5 A")
	before := f.guru.Get("/journal?month=" + month).OK().Len("missing")
	save(f.day(), log(0, "NOT_TAUGHT", " "), nil).Fails(422, "VALIDATION_FAILED")
	save(f.day(), log(0, "TAUGHT", ""), sheet(0, "I")).OK().Is("log.version", 1).Is("sheet.marks.0.status", "I")

	// A stale attendance version rolls the journal back too.
	save(f.day(), log(1, "NOT_TAUGHT", "Rapat"), sheet(0, "H")).Fails(409, "VERSION_CONFLICT")
	save(f.day(), log(0, "TAUGHT", ""), nil).Fails(409, "VERSION_CONFLICT")
	j := f.guru.Get("/journal?month="+month+"&classroomId="+f.class).OK().Is("logs.0.status", "TAUGHT").Is("logs.0.presence.I", 1).Is("logs.0.presence.H", 2)
	if j.Len("missing") != before-1 {
		t.Fatalf("missing went from %d to %d", before, j.Len("missing"))
	}

	yesterday := f.now.AddDate(0, 0, -1)
	if yesterday.Month() == f.now.Month() {
		save(yesterday.Format(time.DateOnly), log(0, "TAUGHT", ""), nil).Fails(422, "DAY_MISMATCH")
		save(yesterday.Format(time.DateOnly), log(0, "REPLACED", "Tukar jam"), nil).OK()
	}
	f.guru.Get(path+f.now.AddDate(0, 0, 1).Format(time.DateOnly)).Fails(422, "DATE_IN_FUTURE")
	f.guru.Get(path+f.now.AddDate(-1, 0, 0).Format(time.DateOnly)).Fails(422, "DATE_OUTSIDE_TERM")

	// Renaming the subject keeps the name the lesson had when it was taught.
	f.guru.Do("PUT", "/subjects/"+f.subject, map[string]any{"name": "Sains"}).OK()
	entry := f.guru.Get(path+f.day()).OK().Is("slot.subject", "Sains").Is("log.subject", "IPAS").Str("log.id")
	f.guru.Do("DELETE", "/schedule/slots/"+slot+"?version=1", nil).Fails(409, "SCHEDULE_HAS_TEACHING_LOGS")
	f.guru.Do("PUT", "/journal/"+entry, log(1, "NOT_TAUGHT", "Rapat")).OK().Is("reason", "Rapat").Is("version", 2)
	f.app.PaidGuru("Lain", "lain@example.test").Do("PUT", "/journal/"+entry, log(2, "TAUGHT", "")).Fails(404, "TEACHING_LOG_NOT_FOUND")
	if r := f.guru.Get("/journal/export?month=" + month).OK(); r.Header.Get("Content-Disposition") == "" || len(r.Raw) == 0 {
		t.Fatal("no workbook")
	}
	f.guru.Do("DELETE", "/journal/"+entry+"?version=1", nil).Fails(409, "VERSION_CONFLICT")
	f.guru.Do("DELETE", "/journal/"+entry+"?version=2", nil).OK()
	f.guru.Get(f.path("/attendance/"+f.day())).OK().Is("version", 1)
}

func TestNotes(t *testing.T) {
	t.Parallel()
	f := setup(t)
	body := func(category string, dimension, level any, shareable bool) map[string]any {
		return map[string]any{"id": uuid(), "studentId": f.students[0], "day": f.day(), "category": category, "dimension": dimension, "level": level, "text": category, "shareable": shareable}
	}
	f.guru.Post(f.path("/notes"), body("P5", "MANDIRI", nil, true)).Fails(422, "VALIDATION_FAILED")
	f.guru.Post(f.path("/notes"), body("POSITIF", "MANDIRI", "BSH", true)).Fails(422, "VALIDATION_FAILED")
	f.guru.Post(f.path("/notes"), body("P5", "MANDIRI", "BSH", true)).OK()
	private := body("PERLU_BIMBINGAN", nil, nil, false)
	f.guru.Post(f.path("/notes"), private).OK()
	f.guru.Post(f.path("/notes"), private).OK()
	f.guru.Get(f.path("/notes")).OK().Is("total", 2).Is("items.0.text", "PERLU_BIMBINGAN")
	f.guru.Get(f.path("/notes?shareable=true")).OK().Is("total", 1).Is("items.0.category", "P5")

	recap := f.guru.Get(f.path("/notes/recap?shareable=true")).OK().Is("items.0.p5.0.level", "BSH")
	if recap.Len("items") != 3 || recap.Len("items.0.recent") != 0 {
		t.Fatalf("a private note reached the shareable recap: %s", recap.Raw)
	}
	f.guru.Get(f.path("/notes/recap?studentId="+f.students[0])).OK().Is("items.0.recent.0.category", "PERLU_BIMBINGAN")

	id := private["id"].(string)
	delete(private, "id")
	delete(private, "studentId")
	private["version"], private["shareable"] = 1, true
	f.guru.Do("PUT", f.path("/notes/"+id), private).OK().Is("shareable", true).Is("version", 2)
	f.guru.Do("PUT", f.path("/notes/"+id), private).Fails(409, "VERSION_CONFLICT")
	f.guru.Do("DELETE", f.path("/notes/"+id+"?version=2"), nil).OK()
}
