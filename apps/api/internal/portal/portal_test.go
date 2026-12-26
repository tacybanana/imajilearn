package portal_test

import (
	"fmt"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

type body = map[string]any

func id(n int) string { return fmt.Sprintf("00000000-0000-4000-8000-%012d", n) }

const exam = `{"type":"daily","semester":1,"minutes":60,"difficulty":"easy","counts":{"multipleChoice":1,"shortAnswer":1,"essay":1},"summary":"","header":{},"questions":[
	{"id":"pg","form":"multipleChoice","difficulty":"easy","prompt":"Alat pernapasan ikan?","options":["Paru-paru","Insang","Kulit","Trakea"],"answer":"B","explanation":"Ikan memakai insang.","rubric":"","level":"C1","score":10},
	{"id":"isian","form":"shortAnswer","difficulty":"easy","prompt":"Panjang meja?","options":[],"answer":"3,5 Meter","explanation":"Diukur.","rubric":"","level":"C1","score":5},
	{"id":"uraian","form":"essay","difficulty":"hard","prompt":"Jelaskan pernapasan.","options":[],"answer":"Pertukaran gas.","explanation":"Rahasia sampai dibuka.","rubric":"RUBRIK-GURU","level":"C3","score":5}]}`

// room is one class of a paying teacher with three students, one exam and an open portal.
type room struct {
	app                       *apitest.App
	guru                      *apitest.Client
	class, subject, year      string
	path, code, exam          string
	budi, citra, dewi         string
	pins                      map[string]string
	students                  map[string]*apitest.Client
	assignment, submissionKey int
}

func document(app *apitest.App, owner, id, kind, content string) {
	app.Exec(`insert into documents (id, account_id, kind, title, subject, grade, body, status, generated_at) values ($1, $2, $3, 'Naskah', 'IPAS', 5, $4::jsonb, 'ready', now())`, id, owner, kind, content)
}

func open(t *testing.T) *room {
	t.Helper()
	app := apitest.New(t)
	r := &room{app: app, guru: app.PaidGuru("Guru Uji", "guru@contoh.test"), exam: id(900), pins: map[string]string{}, students: map[string]*apitest.Client{}, assignment: 100}
	now := time.Now().UTC().Add(7 * time.Hour)
	year := now.Year()
	if now.Month() < time.July {
		year--
	}
	r.subject = r.guru.Post("/subjects", body{"name": "IPAS"}).OK().Str("id")
	class := r.guru.Post("/classrooms", body{"name": "5A", "grade": 5, "academicYear": year}).OK()
	r.class = class.Str("id")
	class = r.guru.Post("/classrooms/"+r.class+"/students", body{"version": 1, "students": []body{
		{"name": "Budi Santoso Putra", "rollNumber": 1, "nisn": nil}, {"name": "Citra", "rollNumber": 2, "nisn": nil}, {"name": "Dewi ayu", "rollNumber": 3, "nisn": nil}}}).OK()
	r.budi, r.citra, r.dewi = class.Str("students.0.id"), class.Str("students.1.id"), class.Str("students.2.id")
	r.path = "/classrooms/" + r.class
	document(app, r.guru.ID, r.exam, "exam", exam)
	r.guru.Get(r.path+"/portal").OK().Is("portal", "")
	r.guru.Do("PUT", r.path+"/portal", body{"open": true, "notice": false}).Fails(422, "NOTICE_ACK_REQUIRED")
	r.code = r.guru.Do("PUT", r.path+"/portal", body{"open": true, "notice": true}).OK().Str("code")
	r.issue()
	return r
}

func (r *room) issue(students ...string) {
	r.app.T.Helper()
	got := r.guru.Post(r.path+"/portal/pins", body{"studentIds": append([]string{}, students...)}).OK()
	for i := range got.Len("cards") {
		r.pins[got.Str(fmt.Sprintf("cards.%d.studentId", i))] = got.Str(fmt.Sprintf("cards.%d.pin", i))
	}
}

func (r *room) signIn(c *apitest.Client, student, pin string) *apitest.Response {
	r.app.T.Helper()
	return c.Post("/rooms/"+r.code+"/session", body{"studentId": student, "pin": pin})
}

func (r *room) student(id string) *apitest.Client {
	r.app.T.Helper()
	if r.students[id] == nil {
		r.students[id] = r.app.Guru()
		r.signIn(r.students[id], id, r.pins[id]).OK()
	}
	return r.students[id]
}

// share publishes the exam, with changes on top of a graded test that adds a column.
func (r *room) share(change body) *apitest.Response {
	r.app.T.Helper()
	r.assignment++
	in := body{"id": id(r.assignment), "source": "EXAM", "sourceId": r.exam, "mode": "NILAI", "mediaKinds": []string{}, "title": "Ulangan IPAS", "instructions": "Teliti ya",
		"dueAt": nil, "place": "RUMAH", "allowLate": false, "reveal": "SETELAH_APPROVE", "maxAttempts": 1,
		"column": body{"subjectId": r.subject, "semester": 1, "kind": "FORMATIF", "new": body{"title": "", "objective": "", "maxScore": 100}}}
	for k, v := range change {
		if v == nil {
			delete(in, k)
		} else {
			in[k] = v
		}
	}
	return r.guru.Post(r.path+"/assignments", in)
}

func (r *room) submit(student, assignment string, attempt int, answers body) *apitest.Response {
	r.app.T.Helper()
	return r.student(student).Do("PUT", fmt.Sprintf("/student/assignments/%s/attempts/%d", assignment, attempt), body{"studentId": student, "answers": answers})
}

var right = body{"pg": body{"option": 1}, "isian": body{"text": " 3.5  METER. "}, "uraian": body{"text": "Oksigen masuk."}}

func TestStudentsSignInWithCodeAndPIN(t *testing.T) {
	r := open(t)
	browser := r.app.Guru()
	browser.Get("/rooms/AAAAAA").Fails(404, "PORTAL_NOT_FOUND")
	roster := browser.Get("/rooms/"+r.code).OK().Is("classroom", "5A").Is("students.0.name", "Budi S.").Is("students.1.name", "Citra").Is("students.2.name", "Dewi A.")
	if strings.Contains(string(roster.Raw), "Santoso") {
		t.Fatal("the public list shows a full name")
	}
	browser.Get("/student/session").Fails(401, "STUDENT_SESSION_REQUIRED")
	r.signIn(browser, r.budi, r.pins[r.budi]).OK().Is("student.name", "Budi S.").Is("code", r.code)
	browser.Get("/student/session").OK().Is("student.id", r.budi)

	// Neither kind of session opens what belongs to the other.
	browser.Get("/me").Fails(401, "UNAUTHENTICATED")
	browser.Get(r.path+"/portal").Fails(401, "UNAUTHENTICATED")
	r.guru.Get("/student/assignments").Fails(401, "STUDENT_SESSION_REQUIRED")

	// A fourth device signs the first one out.
	for range 3 {
		r.signIn(r.app.Guru(), r.budi, r.pins[r.budi]).OK()
	}
	browser.Get("/student/session").Fails(401, "STUDENT_SESSION_REQUIRED")

	r.signIn(browser, r.citra, r.pins[r.citra]).OK()
	r.guru.Do("PUT", r.path+"/portal", body{"open": false, "notice": false}).OK()
	browser.Get("/student/assignments").Fails(403, "CLASSROOM_CLOSED")
	browser.Get("/rooms/"+r.code).Fails(404, "PORTAL_NOT_FOUND")
	r.guru.Do("PUT", r.path+"/portal", body{"open": true, "notice": false}).OK().Is("code", r.code)
	browser.Get("/student/assignments").OK()

	old := r.code
	r.code = r.guru.Post(r.path+"/portal/code", nil).OK().Str("code")
	browser.Get("/rooms/"+old).Fails(404, "PORTAL_NOT_FOUND")
	browser.Get("/student/assignments").OK()
	r.guru.Do("DELETE", r.path+"/portal/sessions", nil).OK().Is("students.0.sessions", 0)
	browser.Get("/student/assignments").Fails(401, "STUDENT_SESSION_REQUIRED")

	r.signIn(browser, r.citra, r.pins[r.citra]).OK()
	r.app.Exec(`update students set left_on = '2020-01-01' where id = $1`, r.citra)
	browser.Get("/student/assignments").Fails(403, "STUDENT_LEFT")
	r.signIn(browser, r.citra, r.pins[r.citra]).Fails(403, "STUDENT_LEFT")
	browser.Do("DELETE", "/student/session", nil).OK()
	browser.Get("/student/session").Fails(401, "STUDENT_SESSION_REQUIRED")
}

func TestWrongPINsLock(t *testing.T) {
	r := open(t)
	browser, pin := r.app.Guru(), r.pins[r.budi]
	wrong := "0000"
	if pin == wrong {
		wrong = "1111"
	}
	for i := 1; i <= 4; i++ {
		got := r.signIn(browser, r.budi, wrong).Fails(401, "PIN_INVALID")
		if want := map[int]string{3: "2", 4: "1"}[i]; got.Str("error.count") != want {
			t.Fatalf("try %d leaves %q, want %q", i, got.Str("error.count"), want)
		}
	}
	r.signIn(browser, r.budi, wrong).Fails(423, "PIN_LOCKED").Is("error.count", 15)
	r.signIn(browser, r.budi, pin).Fails(423, "PIN_LOCKED")
	r.guru.Get(r.path+"/portal").OK().Is("portal.students.0.pin", "LOCKED").Is("portal.students.1.pin", "ACTIVE")
	r.app.Exec(`update student_pins set locked_until = now() - interval '1 second' where student_id = $1`, r.budi)
	for range 4 {
		r.signIn(browser, r.budi, wrong).Fails(401, "PIN_INVALID")
	}
	r.signIn(browser, r.budi, wrong).Fails(423, "PIN_BLOCKED")
	r.app.Exec(`update student_pins set locked_until = null where student_id = $1`, r.budi)
	r.signIn(browser, r.budi, pin).Fails(423, "PIN_BLOCKED")
	r.guru.Do("DELETE", r.path+"/portal/locks/"+r.budi, nil).OK().Is("students.0.pin", "ACTIVE")
	r.signIn(browser, r.budi, pin).OK()

	// Only new students get a card on their own. A named student gets another PIN, and the old sessions end.
	r.guru.Post(r.path+"/portal/pins", body{"studentIds": []string{}}).OK().Is("cards.0", "")
	r.issue(r.budi)
	browser.Get("/student/session").Fails(401, "STUDENT_SESSION_REQUIRED")
	r.signIn(browser, r.budi, r.pins[r.budi]).OK()
	r.guru.Post(r.path+"/portal/pins", body{"studentIds": []string{id(1)}}).Fails(404, "STUDENT_NOT_FOUND")
	if n := r.app.Count(`select count(*) from student_pins where encode(hash, 'escape') like '%' || $1 || '%'`, r.pins[r.budi]); n > 0 {
		t.Fatal("a PIN is stored as it is")
	}
}

func TestWrongPINsFromOneConnectionLeaveTheClassOpen(t *testing.T) {
	r := open(t)
	browser := r.app.Guru()
	wrong := func(pin string) string {
		if pin == "0000" {
			return "1111"
		}
		return "0000"
	}
	// Requests that check no PIN use nothing up, and neither do right ones.
	for range 130 {
		r.signIn(browser, id(1), "0000").Fails(401, "PIN_INVALID")
	}
	for range 5 {
		r.signIn(browser, r.budi, r.pins[r.budi]).OK()
	}
	if n := r.app.Count(`select coalesce(sum(count), 0)::int from rate_limits where key like 'room-pin%'`); n != 0 {
		t.Fatalf("%d tries counted", n)
	}
	for range 60 {
		r.app.Exec(`update student_pins set wrong = 0, blocked = false, locked_until = null`)
		r.signIn(browser, r.budi, wrong(r.pins[r.budi])).Fails(401, "PIN_INVALID")
	}
	r.signIn(browser, r.citra, r.pins[r.citra]).Fails(429, "RATE_LIMITED")

	// The rest of the class sits behind another connection.
	r.app.Exec(`delete from rate_limits where key like 'room-pin-ip:%'`)
	r.signIn(browser, r.citra, r.pins[r.citra]).OK()
}

func TestATeacherWithoutAPlanCanStillCloseTheRoom(t *testing.T) {
	r := open(t)
	student := r.student(r.budi)
	r.app.Exec(`update subscriptions set active_until = now() - interval '1 day'`)
	r.guru.Do("PUT", r.path+"/portal", body{"open": true, "notice": true}).Fails(403, "PLAN_REQUIRED")
	r.guru.Do("DELETE", r.path+"/portal/sessions", nil).OK()
	student.Get("/student/session").Fails(401, "STUDENT_SESSION_REQUIRED")
	r.guru.Do("PUT", r.path+"/portal", body{"open": false, "notice": true}).OK()
	r.signIn(r.app.Guru(), r.budi, r.pins[r.budi]).Fails(404, "PORTAL_NOT_FOUND")
}

func TestClassCodesCannotBeGuessed(t *testing.T) {
	r := open(t)
	browser := r.app.Guru()
	for range 5 {
		browser.Get("/rooms/" + r.code).OK()
	}
	browser.Get("/rooms/ZZZZZZ").Fails(404, "PORTAL_NOT_FOUND")
	if n := r.app.Count(`select count from rate_limits where key like 'room-miss:%'`); n != 1 {
		t.Fatalf("%d misses counted, want 1", n)
	}
	r.app.Exec(`update rate_limits set count = 599 where key like 'room-miss:%'`)
	browser.Get("/rooms/ZZZZZZ").Fails(404, "PORTAL_NOT_FOUND")
	browser.Get("/rooms/ZZZZZZ").Fails(429, "RATE_LIMITED")
}

func TestPINTriesAtOnceMeetTheSameLimit(t *testing.T) {
	r := open(t)
	browser := r.app.Guru()
	wrong := "0000"
	if r.pins[r.budi] == wrong {
		wrong = "1111"
	}
	r.signIn(browser, r.budi, wrong).Fails(401, "PIN_INVALID")
	r.app.Exec(`update rate_limits set count = 58 where key like 'room-pin-ip:%'`)
	r.app.Exec(`update student_pins set wrong = 0`)
	var refused atomic.Int32
	var group sync.WaitGroup
	for range 8 {
		group.Go(func() {
			res, err := browser.Try("POST", "/rooms/"+r.code+"/session", body{"studentId": r.budi, "pin": wrong})
			if err == nil && res.Status == 429 {
				refused.Add(1)
			}
		})
	}
	group.Wait()
	if tried := r.app.Count(`select wrong from student_pins where student_id = $1`, r.budi); tried != 2 || refused.Load() != 6 {
		t.Fatalf("%d tries were checked and %d refused, want 2 and 6", tried, refused.Load())
	}
}

func TestExamFromSharingToGradebook(t *testing.T) {
	r := open(t)
	r.share(body{"column": nil}).Fails(422, "VALIDATION_FAILED")
	r.share(body{"mode": "BACA"}).Fails(422, "VALIDATION_FAILED")
	r.share(body{"sourceId": id(1)}).Fails(404, "SOURCE_NOT_FOUND")
	r.share(body{"dueAt": time.Now().Add(-time.Hour)}).Fails(422, "VALIDATION_FAILED")
	if n := r.app.Count(`select count(*) from assessments`); n != 0 {
		t.Fatalf("a refused share left %d columns", n)
	}
	task := r.share(nil).OK().Is("column.title", "Ulangan IPAS").Is("column.maxScore", 100).Is("counts.submitted", 0).Str("id")
	r.assignment--
	r.share(nil).OK().Is("id", task)
	if n := r.app.Count(`select count(*) from assessments`); n != 1 {
		t.Fatalf("a repeated share made %d columns", n)
	}

	list := r.student(r.budi).Get("/student/assignments").OK().Is("items.0.title", "Ulangan IPAS").Is("items.0.status", "")
	view := r.student(r.budi).Get("/student/assignments/" + task).OK()
	if view.Len("questions") != 3 {
		t.Fatalf("got %s", view.Raw)
	}
	for _, hidden := range []string{"RUBRIK", "Rahasia", "Pertukaran", "3,5 Meter", "Diukur", "answer", "explanation", "sync"} {
		if strings.Contains(string(view.Raw), hidden) || strings.Contains(string(list.Raw), hidden) {
			t.Errorf("a student sees %q in %s", hidden, view.Raw)
		}
	}

	r.submit(r.budi, task, 2, right).Fails(409, "ATTEMPT_CHANGED")
	sent := r.submit(r.budi, task, 1, right).OK().Is("results.0.status", "NEEDS_REVIEW").Is("results.0.score", "").Is("questions.0", "")
	if sent.Len("results.0.review") != 0 {
		t.Fatalf("the key is out before approval: %s", sent.Raw)
	}
	// The same answers again are the same attempt. Other answers are not.
	r.submit(r.budi, task, 1, right).OK()
	r.submit(r.budi, task, 1, body{"pg": body{"option": 0}}).Fails(409, "ATTEMPT_CHANGED")
	r.submit(r.budi, task, 2, right).Fails(409, "ATTEMPTS_EXHAUSTED")
	r.submit(r.citra, task, 1, body{"pg": body{"option": 0}}).OK()
	r.student(r.citra).Do("PUT", "/student/assignments/"+task+"/attempts/1", body{"studentId": r.budi, "answers": body{}}).Fails(401, "STUDENT_SESSION_REQUIRED")

	at := r.path + "/assignments/" + task
	got := r.guru.Get(at).OK().Is("counts.submitted", 2).Is("counts.needsReview", 2).Is("rows.0.submission.score", 15).Is("rows.0.submission.maxScore", 20).Is("rows.2.submission", "").
		Is("analysis.students", 2).Is("analysis.items.0.correctPercent", 50).Is("analysis.items.0.hardest", true).Is("analysis.items.0.distractor.letter", "A").Is("analysis.items.2.correctPercent", "")
	budi, citra := got.Str("rows.0.submission.id"), got.Str("rows.1.submission.id")
	marks := func(submission string, version int, pg, isian, uraian any) *apitest.Response {
		return r.guru.Do("PUT", at+"/submissions/"+submission+"/marks", body{"version": version, "marks": body{
			"pg": body{"score": pg, "comment": ""}, "isian": body{"score": isian, "comment": ""}, "uraian": body{"score": uraian, "comment": "Bagus"}}})
	}
	r.guru.Post(at+"/approval", body{"submissionIds": []string{budi}}).Fails(409, "SUBMISSION_NOT_READY")
	marks(budi, 1, 10, 5, 5.5).Fails(422, "VALIDATION_FAILED")
	marks(budi, 1, 10, 5, 0.3).Fails(422, "VALIDATION_FAILED")
	marks(budi, 1, 10, 5, 2.5).OK().Is("rows.0.submission.status", "REVIEWED").Is("rows.0.submission.score", 17.5).Is("rows.0.submission.marks.uraian.overridden", false).Is("counts.ready", 1)
	marks(budi, 1, 10, 5, 3).Fails(409, "VERSION_CONFLICT")

	column := r.app.Count(`select count(*) from assessments where version = 1`)
	r.guru.Post(at+"/approval", body{"submissionIds": []string{}}).OK().Is("approved", 1).Is("conflicts", 0).Is("assignment.rows.0.submission.finalScore", 87.5).Is("assignment.rows.0.submission.sync", "SYNCED")
	r.guru.Post(at+"/approval", body{"submissionIds": []string{}}).OK().Is("approved", 0)
	if column != 1 || r.app.Count(`select count(*) from assessments where version = 2`) != 1 || r.app.Count(`select count(*) from scores where score = 87.5 and student_id = $1`, r.budi) != 1 {
		t.Fatal("the approved score did not reach the gradebook once")
	}
	r.student(r.budi).Get("/student/assignments/"+task).OK().Is("results.0.finalScore", 87.5).Is("results.0.score", 17.5).Is("results.0.review.0.number", 1)
	if raw := string(r.student(r.budi).Get("/student/assignments/" + task).OK().Raw); !strings.Contains(raw, "Rahasia sampai dibuka") || !strings.Contains(raw, "Insang") || strings.Contains(raw, "RUBRIK") {
		t.Fatalf("got %s", raw)
	}
	if raw := string(r.student(r.citra).Get("/student/assignments/" + task).OK().Raw); strings.Contains(raw, "Rahasia") {
		t.Fatal("another student's approval opened the key")
	}

	// A changed mark waits for another approval. A score that was changed by hand meanwhile is not overwritten.
	marks(budi, 3, 10, 5, 5).OK().Is("rows.0.submission.status", "REGRADE_PENDING")
	r.app.Exec(`update scores set score = 60 where student_id = $1`, r.budi)
	r.guru.Post(at+"/approval", body{"submissionIds": []string{}}).OK().Is("approved", 1).Is("conflicts", 1).Is("assignment.rows.0.submission.conflictScore", 60)
	resolve := func(version int, use string) *apitest.Response {
		return r.guru.Do("PUT", at+"/submissions/"+budi+"/resolution", body{"version": version, "use": use})
	}
	resolve(4, "ASSIGNMENT").Fails(409, "VERSION_CONFLICT")
	resolve(5, "ASSIGNMENT").OK().Is("rows.0.submission.sync", "SYNCED")
	resolve(6, "GRADEBOOK").Fails(409, "NOT_IN_CONFLICT")
	if r.app.Count(`select count(*) from scores where score = 100 and student_id = $1`, r.budi) != 1 {
		t.Fatal("the chosen score is not in the gradebook")
	}

	// An excused student keeps that state until the teacher decides.
	marks(citra, 1, 0, 0, 1).OK()
	r.app.Exec(`insert into scores (assessment_id, student_id, excused) select assessment_id, $1, true from class_assignments`, r.citra)
	r.guru.Post(at+"/approval", body{"submissionIds": []string{citra}}).OK().Is("conflicts", 1).Is("assignment.rows.1.submission.conflictScore", "")
	r.guru.Do("PUT", at+"/submissions/"+citra+"/resolution", body{"version": 3, "use": "GRADEBOOK"}).OK().Is("rows.1.submission.sync", "KEPT")

	// Without its column, a score has nowhere to go.
	r.submit(r.dewi, task, 1, right).OK()
	dewi := r.guru.Get(at).OK().Str("rows.2.submission.id")
	marks(dewi, 1, 10, 5, 5).OK()
	r.app.Exec(`delete from assessments`)
	r.guru.Post(at+"/approval", body{"submissionIds": []string{}}).OK().Is("approved", 0).Is("assignment.column", "").Is("assignment.rows.2.submission.sync", "LINK_MISSING")

	r.guru.Do("DELETE", at, nil).Fails(409, "ASSIGNMENT_HAS_SUBMISSIONS")
	version := r.guru.Get(r.path).OK().Str("version")
	r.guru.Do("DELETE", r.path+"/students/"+r.dewi+"?version="+version, nil).Fails(409, "STUDENT_HAS_RECORDS")
	r.guru.Do("PUT", at+"/status", body{"status": "CLOSED"}).OK()
	r.student(r.budi).Get("/student/assignments/"+task).Fails(404, "ASSIGNMENT_NOT_FOUND")
	r.guru.Do("PUT", at+"/status", body{"status": "ARCHIVED"}).OK()
	r.guru.Do("PUT", at+"/status", body{"status": "PUBLISHED"}).Fails(409, "ASSIGNMENT_ARCHIVED")
}

func TestPracticeCanBeRepeated(t *testing.T) {
	r := open(t)
	task := r.share(body{"mode": "LATIHAN", "maxAttempts": 2, "reveal": "SETELAH_KIRIM", "column": nil}).OK().Is("column", "").Str("id")
	first := r.submit(r.budi, task, 1, body{"pg": body{"option": 0}}).OK().Is("results.0.score", 0).Is("results.0.maxScore", 20)
	if first.Len("results.0.review") != 3 || first.Len("questions") != 3 {
		t.Fatalf("got %s", first.Raw)
	}
	r.submit(r.budi, task, 2, right).OK().Is("results.1.score", 15).Is("questions.0", "")
	r.submit(r.budi, task, 3, right).Fails(409, "ATTEMPTS_EXHAUSTED")
	r.guru.Get(r.path+"/assignments/"+task).OK().Is("submissions", 2).Is("rows.0.submission.attempt", 2)
	r.guru.Post(r.path+"/assignments/"+task+"/approval", body{"submissionIds": []string{}}).Fails(409, "NOT_GRADABLE")
}

func TestDeadline(t *testing.T) {
	r := open(t)
	due := time.Now().Add(time.Hour)
	strict := r.share(body{"dueAt": due, "mode": "LATIHAN", "reveal": "SETELAH_TENGGAT", "column": nil}).OK().Str("id")
	lenient := r.share(body{"dueAt": due, "mode": "LATIHAN", "reveal": "TIDAK", "allowLate": true, "column": nil}).OK().Str("id")
	r.submit(r.budi, strict, 1, right).OK().Is("results.0.score", "")
	r.app.Exec(`update class_assignments set due_at = now() - interval '1 minute'`)
	r.student(r.budi).Get("/student/assignments/"+strict).OK().Is("results.0.score", 15)
	r.submit(r.citra, strict, 1, right).Fails(409, "ASSIGNMENT_CLOSED")
	r.submit(r.budi, strict, 1, right).OK()
	r.submit(r.citra, lenient, 1, right).OK().Is("results.0.late", true).Is("results.0.score", "")
}

func TestAnswersWaitUntilNobodyCanHandIn(t *testing.T) {
	r := open(t)
	task := r.share(body{"dueAt": time.Now().Add(time.Hour), "mode": "LATIHAN", "reveal": "SETELAH_TENGGAT", "allowLate": true, "column": nil}).OK().Str("id")
	path := "/student/assignments/" + task
	status := func(v string) {
		r.guru.Do("PUT", r.path+"/assignments/"+task+"/status", body{"status": v}).OK()
	}
	r.submit(r.budi, task, 1, right).OK().Is("results.0.score", "")
	// Closed by mistake before the deadline: nothing is out yet, so it can open again.
	status("CLOSED")
	r.student(r.budi).Get(path).OK().Is("closed", true).Is("results.0.score", "")
	status("PUBLISHED")
	r.app.Exec(`update class_assignments set due_at = now() - interval '1 minute'`)
	if n := r.student(r.budi).Get(path).OK().Is("closed", false).Is("results.0.score", "").Len("results.0.review"); n != 0 {
		t.Fatalf("%d answers are out while late work is accepted", n)
	}
	status("CLOSED")
	if n := r.student(r.budi).Get(path).OK().Is("closed", true).Is("results.0.score", 15).Len("results.0.review"); n == 0 {
		t.Fatal("the answers never came")
	}
	r.submit(r.budi, task, 2, right).Fails(409, "ASSIGNMENT_CLOSED")
	// Whoever handed nothing in sees nothing, as before.
	r.student(r.citra).Get(path).Fails(404, "ASSIGNMENT_NOT_FOUND")
	r.guru.Do("PUT", r.path+"/assignments/"+task+"/status", body{"status": "PUBLISHED"}).Fails(409, "ANSWERS_SHOWN")
}

func TestWorksheetAndMediaForStudents(t *testing.T) {
	r := open(t)
	document(r.app, r.guru.ID, id(901), "worksheet", `{"type":"matching","instruction":"Pasangkan","notes":"CATATAN-GURU","matching":{"pairs":[
		{"id":"1","left":"A1","right":"B1"},{"id":"2","left":"A2","right":"B2"},{"id":"3","left":"A3","right":"B3"},{"id":"4","left":"A4","right":"B4"}]}}`)
	reading := body{"source": "LKPD", "sourceId": id(901), "mode": "BACA", "column": nil}
	task := r.share(reading).OK().Is("analysis", "").Str("id")
	view := r.student(r.budi).Get("/student/assignments/"+task).OK().Is("worksheet.left.0", "A1")
	if view.Len("worksheet.right") != 4 || strings.Contains(string(view.Raw), "CATATAN") {
		t.Fatalf("got %s", view.Raw)
	}
	r.submit(r.budi, task, 1, body{}).OK().Is("results.0.status", "COMPLETED").Is("status", "COMPLETED")
	r.submit(r.budi, task, 1, body{}).OK()

	r.app.Exec(`insert into materials (id, account_id, title, text) values ($1, $2, 'Ikan', 'x')`, id(902), r.guru.ID)
	r.app.Exec(`insert into media (id, account_id, material_id, kind, title, status, content, generated_at) values ($1, $2, $3, 'reading', 'Ikan', 'ready', $4::jsonb, now())`,
		id(903), r.guru.ID, id(902), `{"title":"Ikan","sections":[{"heading":"Insang","paragraphs":["Ikan bernapas."],"scene":"HINT"}],"quiz":[]}`)
	r.app.Exec(`insert into media_pictures (media_id, position, body) values ($1, 0, decode('89504e470d0a1a0a', 'hex'))`, id(903))
	media := func(kinds ...string) body {
		return body{"source": "MATERIAL", "sourceId": id(902), "mode": "BACA", "column": nil, "mediaKinds": kinds}
	}
	r.share(media()).Fails(422, "VALIDATION_FAILED")
	r.share(media("reading", "slides")).Fails(409, "MEDIA_NOT_READY")
	r.app.Exec(`insert into media (id, account_id, material_id, kind, pages, title, status, content, generated_at) values ($1, $2, $3, 'reading', '{2}', 'Bab 2', 'ready', '{"title":"Bab 2","sections":[],"quiz":[]}', now() + interval '1 minute')`, id(904), r.guru.ID, id(902))
	latest := r.share(media("reading")).OK().Str("id")
	r.student(r.budi).Get("/student/assignments/"+latest).OK().Is("media.0.title", "Bab 2")
	pinned := media("reading")
	pinned["mediaId"] = id(903)
	task = r.share(pinned).OK().Str("id")
	view = r.student(r.budi).Get("/student/assignments/"+task).OK().Is("media.0.reading.sections.0.heading", "Insang").Is("media.0.pictures.0", true)
	if strings.Contains(string(view.Raw), "HINT") {
		t.Fatal("a student sees the hint for the illustrator")
	}
	picture := "/student/assignments/" + task + "/media/" + id(903) + "/pictures/"
	if got := r.student(r.budi).Get(picture + "0").OK().Header.Get("Content-Type"); got != "image/png" {
		t.Fatalf("got %s", got)
	}
	r.student(r.budi).Get(picture+"1").Fails(404, "MEDIA_NOT_FOUND")
	r.student(r.budi).Get("/student/assignments/"+id(101)+"/media/"+id(903)+"/pictures/0").Fails(404, "ASSIGNMENT_NOT_FOUND")
	r.app.Exec(`delete from materials`)
	if got := r.student(r.budi).Get("/student/assignments/" + task).OK(); got.Len("media") != 0 {
		t.Fatalf("got %s", got.Raw)
	}
}

func TestPortalStaysWithItsTeacher(t *testing.T) {
	r := open(t)
	task := r.share(nil).OK().Str("id")
	r.submit(r.budi, task, 1, right).OK()
	at := r.path + "/assignments/" + task
	submission := r.guru.Get(at).OK().Str("rows.0.submission.id")
	other := r.app.PaidGuru("Guru Lain", "lain@contoh.test")
	class := other.Post("/classrooms", body{"name": "5A", "grade": 5, "academicYear": 2026}).OK().Str("id")
	other.Do("PUT", "/classrooms/"+class+"/portal", body{"open": true, "notice": true}).OK()
	for _, call := range [][2]string{{"GET", r.path + "/portal"}, {"POST", r.path + "/portal/code"}, {"DELETE", r.path + "/portal/sessions"}, {"DELETE", r.path + "/portal/locks/" + r.budi}, {"GET", at}, {"DELETE", at}} {
		other.Do(call[0], call[1], nil).Fails(404, "CLASSROOM_NOT_FOUND")
	}
	other.Do("PUT", r.path+"/portal", body{"open": false, "notice": true}).Fails(404, "CLASSROOM_NOT_FOUND")
	other.Post(r.path+"/portal/pins", body{"studentIds": []string{r.budi}}).Fails(404, "CLASSROOM_NOT_FOUND")
	other.Post("/classrooms/"+class+"/portal/pins", body{"studentIds": []string{r.budi}}).Fails(404, "STUDENT_NOT_FOUND")
	other.Get("/classrooms/"+class+"/assignments/"+task).Fails(404, "ASSIGNMENT_NOT_FOUND")
	other.Do("PUT", "/classrooms/"+class+"/assignments/"+task+"/submissions/"+submission+"/marks", body{"version": 1, "marks": body{}}).Fails(404, "ASSIGNMENT_NOT_FOUND")
	other.Post("/classrooms/"+class+"/assignments", body{"id": task, "source": "EXAM", "sourceId": r.exam, "mode": "LATIHAN", "mediaKinds": []string{}, "title": "x", "instructions": "", "dueAt": nil, "place": "KELAS", "allowLate": false, "reveal": "TIDAK", "maxAttempts": 1}).Fails(404, "SOURCE_NOT_FOUND")

	// Reading goes on after the plan ends. Changes and new sign-in cards wait for a renewal, and students keep their work.
	r.app.Exec(`update subscriptions set active_until = now() - interval '60 days' where account_id = $1`, r.guru.ID)
	r.guru.Get(at).OK()
	r.guru.Post(at+"/approval", body{"submissionIds": []string{}}).Fails(403, "PLAN_REQUIRED")
	r.student(r.budi).Get("/student/assignments/" + task).OK()
}

func TestTwoDevicesSubmitOnce(t *testing.T) {
	r := open(t)
	task := r.share(nil).OK().Str("id")
	a, b := r.student(r.budi), r.app.Guru()
	r.signIn(b, r.budi, r.pins[r.budi]).OK()
	var wg sync.WaitGroup
	status := make([]int, 2)
	for i, c := range []*apitest.Client{a, b} {
		wg.Go(func() {
			answers := body{"pg": body{"option": i}}
			if res, err := c.Try("PUT", "/student/assignments/"+url.PathEscape(task)+"/attempts/1", body{"studentId": r.budi, "answers": answers}); err == nil {
				status[i] = res.Status
			}
		})
	}
	wg.Wait()
	if status[0]+status[1] != 200+409 || r.app.Count(`select count(*) from class_submissions`) != 1 {
		t.Fatalf("got %v", status)
	}
}
