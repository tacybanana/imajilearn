package studio_test

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

func id(n int) string { return fmt.Sprintf("00000000-0000-4000-8000-%012d", n) }

func lessonPDF(t *testing.T) []byte {
	t.Helper()
	body, err := os.ReadFile("../../../../tests/fixtures/pernapasan.pdf")
	if err != nil {
		t.Fatal(err)
	}
	return body
}

func upload(c *apitest.Client, n int, title, text string) *apitest.Response {
	return c.Upload("/materials", map[string]string{"id": id(n), "title": title, "text": text}, "", nil)
}

func draft(c *apitest.Client, material string, pages ...int) *apitest.Response {
	return draftOf(c, "reading", material, pages...)
}

func draftOf(c *apitest.Client, kind, material string, pages ...int) *apitest.Response {
	return c.Post("/media", map[string]any{"materialId": material, "kind": kind, "pages": append([]int{}, pages...)})
}

func TestMaterials(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	subject := guru.Post("/subjects", map[string]any{"name": "IPAS"}).OK().Str("id")

	m := guru.Upload("/materials", map[string]string{"id": id(1), "title": "  Sistem   Pernapasan ", "subjectId": subject}, `C:\berkas\napas.pdf`, lessonPDF(t)).OK()
	m.Is("title", "Sistem Pernapasan").Is("file.name", "napas.pdf").Is("pages", 4).Is("problem", "").Is("subjectId", subject)
	guru.Upload("/materials", map[string]string{"id": id(1), "title": "Sistem Pernapasan"}, "napas.pdf", lessonPDF(t)).OK()
	if n := guru.Get("/materials").OK().Len("items"); n != 1 {
		t.Fatalf("a retried upload made %d materials", n)
	}
	guru.Get("/materials/"+id(1)).OK().Is("sections.2.title", "Bab 3 Paru-paru").Is("sections.2.first", 3)
	if r := guru.Get("/materials/" + id(1) + "/pages/2").OK(); r.Header.Get("Content-Type") != "image/jpeg" || !strings.Contains(r.Header.Get("Cache-Control"), "private") {
		t.Fatal(r.Header)
	}
	guru.Get("/materials/"+id(1)+"/pages/5").Fails(404, "PAGE_NOT_FOUND")
	if r := guru.Get("/materials/" + id(1) + "/file").OK(); len(r.Raw) != len(lessonPDF(t)) {
		t.Fatalf("%d bytes", len(r.Raw))
	}

	guru.Upload("/materials", map[string]string{"id": id(2), "title": "Kosong"}, "", nil).Fails(422, "VALIDATION_FAILED")
	guru.Upload("/materials", map[string]string{"id": id(2), "title": "Gambar"}, "foto.png", []byte("x")).Fails(422, "VALIDATION_FAILED")
	guru.Upload("/materials", map[string]string{"id": id(2), "title": "Palsu"}, "palsu.pdf", []byte("bukan pdf")).Fails(422, "VALIDATION_FAILED")
	guru.Upload("/materials", map[string]string{"id": id(2), "title": "Lain", "subjectId": id(99)}, "a.txt", []byte("Isi materi")).Fails(422, "VALIDATION_FAILED")
	guru.Upload("/materials", map[string]string{"id": id(2), "title": "Panjang"}, "a.txt", []byte(strings.Repeat("a ", 25_000))).OK().Is("problem", "TOO_LONG")
	guru.Upload("/materials", map[string]string{"id": id(3), "title": "Rusak"}, "rusak.pdf", append([]byte("%PDF-1.7\n"), 0, 1, 2)).OK().Is("problem", "UNREADABLE")

	change := func(version int, archived bool) *apitest.Response {
		return guru.Do("PUT", "/materials/"+id(1), map[string]any{"version": version, "subjectId": nil, "pinned": true, "archived": archived})
	}
	change(1, true).OK().Is("subjectId", "").Is("archived", true)
	change(1, false).Fails(409, "VERSION_CONFLICT")
	draft(guru, id(1)).Fails(409, "MATERIAL_ARCHIVED")

	// A subject in use stays, and a second teacher finds nothing.
	guru.Do("PUT", "/materials/"+id(1), map[string]any{"version": 2, "subjectId": subject, "pinned": false, "archived": false}).OK()
	guru.Do("DELETE", "/subjects/"+subject, nil).Fails(409, "SUBJECT_IN_USE")
	other := app.PaidGuru("Pak Lain", "lain@example.test")
	for _, path := range []string{"", "/file", "/pages/1"} {
		other.Get("/materials/"+id(1)+path).Fails(404, "MATERIAL_NOT_FOUND")
	}
	other.Upload("/materials", map[string]string{"id": id(1), "title": "Rebut", "text": "Isi"}, "", nil).Fails(404, "MATERIAL_NOT_FOUND")
	other.Do("DELETE", "/materials/"+id(1)+"?version=3", nil).Fails(404, "MATERIAL_NOT_FOUND")
	draft(other, id(1)).Fails(404, "MATERIAL_NOT_FOUND")

	free := app.SignUp("Tanpa Paket", "gratis@example.test")
	upload(free, 9, "Materi", "Isi materi").Fails(403, "PLAN_REQUIRED")
	guru.Do("DELETE", "/materials/"+id(1)+"?version=3", nil).OK()
	if n := app.Count(`select count(*) from material_files where material_id = $1`, id(1)); n != 0 {
		t.Fatal("the file outlived its material")
	}
}

func TestReadingFromPages(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	guru.Upload("/materials", map[string]string{"id": id(1), "title": "Sistem Pernapasan"}, "napas.pdf", lessonPDF(t)).OK()
	draft(guru, id(1), 5).Fails(422, "VALIDATION_FAILED")
	m := draft(guru, id(1), 3, 3).OK().Is("status", "draft").Is("title", "Bab 3 Paru-paru").Is("pages.0", 3)
	if whole := draft(guru, id(1), 4, 3, 2, 1).OK(); whole.Len("pages") != 0 {
		t.Fatalf("every page should count as the whole file: %s", whole.Raw)
	}
	if again := draft(guru, id(1), 3).OK(); again.Str("id") != m.Str("id") {
		t.Fatal("the same choice made a second draft")
	}
	path := "/media/" + m.Str("id")
	guru.Post(path+"/generation", nil).OK().Is("status", "queued")
	guru.Post(path+"/generation", nil).OK()
	if n := app.Count(`select count(*) from ai_units`); n != 1 {
		t.Fatalf("%d units for one generation", n)
	}
	app.Work()

	done := guru.Get(path).OK().Is("status", "ready").Is("done", 2).Is("total", 2).Is("reading.quiz.0.answerIndex", 0).Is("pictures.0", true)
	if text := string(done.Raw); !strings.Contains(text, "alveolus") || strings.Contains(text, "Olahraga teratur") || strings.Contains(text, "scene") {
		t.Fatal(text)
	}
	// The first section is about the figure in the file, and the second one gets a drawing.
	for position, want := range []string{"image/jpeg", "image/png"} {
		if r := guru.Get(fmt.Sprintf("%s/pictures/%d", path, position)).OK(); r.Header.Get("Content-Type") != want {
			t.Fatal(r.Header)
		}
	}
	guru.Get(path+"/pictures/2").Fails(404, "MEDIA_NOT_FOUND")
	guru.Get("/materials").OK().Is("items.0.media.0", "reading")
	guru.Get("/media?kind=reading").OK().Is("counts.drafts", 1).Is("counts.ready", 1)
	guru.Get("/media?kind=reading&tab=ready&q=NAPAS.pdf").OK().Is("items.0.source.pdf", true)
	if n := guru.Get("/media?kind=reading&tab=ready&q=%25").OK().Len("items"); n != 0 {
		t.Fatal("a percent sign must not match everything")
	}

	other := app.PaidGuru("Pak Lain", "lain@example.test")
	other.Get(path).Fails(404, "MEDIA_NOT_FOUND")
	other.Get(path+"/pictures/0").Fails(404, "MEDIA_NOT_FOUND")
	other.Post(path+"/generation", nil).Fails(404, "MEDIA_NOT_FOUND")

	// The plan ends: the result stays, and only new work is refused.
	app.Exec(`update subscriptions set active_until = now() - interval '1 day'`)
	guru.Get(path).OK()
	guru.Post(path+"/generation", nil).Fails(403, "PLAN_REQUIRED")
}

// script answers text requests from a function, and pictures from the fixture unless told otherwise.
type script struct {
	mu     sync.Mutex
	calls  int
	answer func(call int, r ai.Request) (json.RawMessage, error)
}

func (s *script) Write(ctx context.Context, r ai.Request) (json.RawMessage, []ai.Usage, error) {
	if r.Feature == "illustration" {
		return ai.Fixture().Writer.Write(ctx, r)
	}
	s.mu.Lock()
	s.calls++
	call := s.calls
	s.mu.Unlock()
	raw, err := s.answer(call, r)
	if raw == nil && err == nil {
		return ai.Fixture().Writer.Write(ctx, r)
	}
	tokens := 100
	return raw, []ai.Usage{{Provider: "uji", Model: "uji", Tokens: &tokens}}, err
}

func generate(app *apitest.App, c *apitest.Client, n int, text string) string {
	app.T.Helper()
	return generateOf(app, c, "reading", n, text)
}

func generateOf(app *apitest.App, c *apitest.Client, kind string, n int, text string) string {
	app.T.Helper()
	upload(c, n, "Materi", text).OK()
	path := "/media/" + draftOf(c, kind, id(n)).OK().Str("id")
	c.Post(path+"/generation", nil).OK()
	return path
}

func TestAnswersAreCorrectedAndSplit(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")

	writer := &script{answer: func(call int, r ai.Request) (json.RawMessage, error) {
		if call == 1 {
			return json.RawMessage(`{"title":"A","sections":[],"quiz":[]}`), nil
		}
		if call == 2 && !strings.Contains(r.System, "Perbaikan:") {
			t.Error("the second request does not say what was wrong")
		}
		return nil, nil
	}}
	app.AI.Writer = writer
	path := generate(app, guru, 1, "Air mengalir ke tempat rendah. Matahari menguapkan air laut.")
	app.Work()
	guru.Get(path).OK().Is("status", "ready")
	if writer.calls != 2 {
		t.Fatalf("%d requests", writer.calls)
	}

	// An answer that is cut off halves its text until it fits. Nothing gets lost.
	app.AI.Writer = &script{answer: func(_ int, r ai.Request) (json.RawMessage, error) {
		if len(r.Data.(map[string]string)["text"]) > 1500 {
			return nil, &ai.Error{Code: ai.TooLong}
		}
		return nil, nil
	}}
	var text strings.Builder
	for i := range 80 {
		fmt.Fprintf(&text, "Fakta nomor %d tentang daur air di bumi kita. ", i)
	}
	path = generate(app, guru, 2, text.String())
	app.Work()
	out := string(guru.Get(path).OK().Is("status", "ready").Raw)
	for i := range 80 {
		if !strings.Contains(out, fmt.Sprintf("Fakta nomor %d ", i)) {
			t.Fatalf("fact %d is missing", i)
		}
	}
}

func TestFailuresGiveTheUnitBack(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	units := func() int { return app.Count(`select count(*) from ai_units where not released`) }

	down := true
	app.AI.Writer = &script{answer: func(int, ai.Request) (json.RawMessage, error) {
		if down {
			return nil, &ai.Error{Code: ai.Unavailable, Wait: time.Hour}
		}
		return nil, nil
	}}
	path := generate(app, guru, 1, "Air mengalir ke tempat rendah.")
	app.Work()
	guru.Get(path).OK().Is("status", "queued").Is("waiting", true)
	if units() != 1 {
		t.Fatal("a job that still tries keeps its unit")
	}
	down = false
	app.Exec(`update media set run_after = now()`)
	app.Work()
	guru.Get(path).OK().Is("status", "ready")

	app.AI.Writer = &script{answer: func(int, ai.Request) (json.RawMessage, error) { return nil, &ai.Error{Code: ai.Denied} }}
	path = generate(app, guru, 2, "Air mengalir ke tempat rendah.")
	app.Work()
	guru.Get(path).OK().Is("status", "failed").Is("problem.code", ai.Denied)
	if units() != 1 {
		t.Fatalf("%d units are still taken", units())
	}
	if n := app.Count(`select count(*) from ai_calls where failed`); n != 2 {
		t.Fatalf("%d failed calls on record", n)
	}
	app.AI.Writer = ai.Fixture().Writer
	guru.Post(path+"/generation", nil).OK()
	app.Work()
	guru.Get(path).OK().Is("status", "ready")
}

func TestAStoppedWorkerIsReplaced(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	var taken bool
	app.AI.Writer = &script{answer: func(int, ai.Request) (json.RawMessage, error) {
		if !taken {
			// Another worker takes over while this one waits for its answer.
			taken = true
			app.Exec(`update media set tries = tries + 1, run_after = now() - interval '1 second'`)
		}
		return nil, nil
	}}
	path := generate(app, guru, 1, "Air mengalir ke tempat rendah.")
	if n := app.Work(); n != 2 {
		t.Fatalf("picked up %d times", n)
	}
	guru.Get(path).OK().Is("status", "ready")

	// A job that keeps stopping the process ends instead of coming back forever.
	path = generate(app, guru, 2, "Air mengalir ke tempat rendah.")
	app.Exec(`update media set status = 'running', tries = 8 where status = 'queued'`)
	app.Work()
	guru.Get(path).OK().Is("status", "failed").Is("problem.code", "MEDIA_INTERRUPTED")
}

func TestOneTeacherLeavesWorkersForOthers(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	busy, other := app.PaidGuru("Bu Rani", "rani@example.test"), app.PaidGuru("Pak Budi", "budi@example.test")
	for n := range 3 {
		generate(app, busy, 1+n, "Air mengalir ke tempat rendah.")
	}
	late := generate(app, other, 10, "Air mengalir ke tempat rendah.")
	app.Exec(`update media set status = 'running', tries = 1, run_after = now() + interval '5 minutes' where id in (select id from media where account_id = $1 limit 2)`, busy.ID)
	if n := app.Work(); n != 1 {
		t.Fatalf("%d jobs ran, want only the other teacher's", n)
	}
	other.Get(late).OK().Is("status", "ready")
}

func TestPaidRefundsAreLimited(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	app.Exec(`update platform_settings set ai_teacher_limit = 5`)
	spent := func() int { return app.Count(`select count(*) from ai_units where not released`) }
	fail := func(n int, paid bool) {
		upload(guru, n, "Materi", "Air mengalir ke tempat rendah.").OK()
		guru.Post("/media/"+draft(guru, id(n)).OK().Str("id")+"/generation", nil).OK()
		if paid {
			app.Exec(`insert into ai_calls (unit_id, provider, model, failed) select unit_id, 'uji', 'uji', false from media where status = 'queued'`)
		}
		app.Exec(`update materials set archived = true`)
		app.Work()
	}
	for n := range ai.PaidRefunds {
		fail(1+n, true)
	}
	if spent() != 0 {
		t.Fatalf("%d units spent on the first failures", spent())
	}
	fail(10, true)
	if spent() != 1 {
		t.Fatalf("%d units spent, want 1", spent())
	}
	// An outage costs nothing, however often it happens.
	fail(11, false)
	fail(12, false)
	if spent() != 1 {
		t.Fatalf("%d units spent after an outage, want 1", spent())
	}
}

func TestDailyLimits(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	start := func(c *apitest.Client, n int) *apitest.Response {
		upload(c, n, "Materi", "Air mengalir ke tempat rendah.").OK()
		return c.Post("/media/"+draft(c, id(n)).OK().Str("id")+"/generation", nil)
	}
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	app.Exec(`update platform_settings set ai_teacher_limit = 1`)
	start(guru, 1).OK()
	start(guru, 2).Fails(429, "AI_DAILY_LIMIT")
	app.Exec(`update ai_units set day = day - 1`)
	start(guru, 3).OK()

	admin := app.PaidSchool("SD Contoh", "admin@example.test")
	one, two := app.Join(admin, "Guru Satu", "satu@example.test", "TEACHER"), app.Join(admin, "Guru Dua", "dua@example.test", "TEACHER")
	app.Exec(`update schools set ai_school_limit = 2, ai_member_limit = 1`)
	start(one, 11).OK()
	start(one, 12).Fails(429, "AI_DAILY_LIMIT")
	start(two, 13).OK()
	app.Exec(`update schools set ai_member_limit = null`)
	start(two, 14).Fails(429, "AI_DAILY_LIMIT")
	app.Exec(`update schools set ai_school_limit = 0`)
	app.Exec(`update ai_units set day = day - 1`)
	start(two, 15).Fails(429, "AI_DAILY_LIMIT")

	// Ten requests at once never pass a limit of three.
	app.Exec(`update platform_settings set ai_teacher_limit = 3`)
	var paths []string
	for n := 20; n < 30; n++ {
		upload(guru, n, "Materi", "Air mengalir ke tempat rendah.").OK()
		paths = append(paths, "/media/"+draft(guru, id(n)).OK().Str("id")+"/generation")
	}
	var group sync.WaitGroup
	var mu sync.Mutex
	granted := 0
	for _, path := range paths {
		group.Go(func() {
			if r, err := guru.Try("POST", path, nil); err == nil && r.Status == 200 {
				mu.Lock()
				granted++
				mu.Unlock()
			}
		})
	}
	group.Wait()
	if granted != 3 {
		t.Fatalf("%d of 3 granted", granted)
	}
}

// painter keeps what it was asked and answers from a function.
type painter struct {
	mu     sync.Mutex
	tasks  []string
	answer func(call int, task string, save func(string) error) ([]byte, error)
}

func (p *painter) Paint(ctx context.Context, prompt, task string, save func(string) error) ([]byte, ai.Usage, error) {
	p.mu.Lock()
	p.tasks = append(p.tasks, task)
	call := len(p.tasks)
	p.mu.Unlock()
	body, err := p.answer(call, task, save)
	if body == nil && err == nil {
		return ai.Fixture().Painters[0].Paint(ctx, prompt, task, save)
	}
	return body, ai.Usage{Provider: "uji", Model: "uji", Task: task}, err
}

type reviewer func(relaxed bool) bool

func (r reviewer) Accept(_ context.Context, _ []byte, _, _ string, relaxed bool) (bool, ai.Usage, error) {
	return r(relaxed), ai.Usage{Provider: "uji", Model: "uji"}, nil
}

func TestPicturesArePaidOnce(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")

	// The first try is cut off after the order went out. The second one asks for the same order.
	first := &painter{answer: func(call int, task string, save func(string) error) ([]byte, error) {
		if call == 1 {
			if err := save("tugas-berbayar"); err != nil {
				return nil, err
			}
			return nil, &ai.Error{Code: ai.Unavailable, Wait: time.Millisecond}
		}
		return nil, nil
	}}
	app.AI.Painters = []ai.Painter{first}
	path := generate(app, guru, 1, "Air mengalir ke tempat rendah.")
	for guru.Get(path).OK().Str("status") != "ready" {
		app.Work()
		time.Sleep(2 * time.Millisecond)
	}
	if strings.Join(first.tasks, ",") != ",tugas-berbayar" {
		t.Fatalf("%q", first.tasks)
	}

	// An unclear order is not repeated with the same painter. The next painter takes over.
	unsure := &painter{answer: func(_ int, _ string, save func(string) error) ([]byte, error) {
		return nil, &ai.Error{Code: ai.Unknown}
	}}
	spare := &painter{answer: func(int, string, func(string) error) ([]byte, error) { return nil, nil }}
	app.AI.Painters = []ai.Painter{unsure, spare}
	path = generate(app, guru, 2, "Air mengalir ke tempat rendah.")
	app.Work()
	guru.Get(path).OK().Is("status", "ready").Is("pictures.0", true)
	if len(unsure.tasks) != 1 || len(spare.tasks) != 1 {
		t.Fatalf("%q %q", unsure.tasks, spare.tasks)
	}

	// A drawing that is wrong twice is left out, and the lesson is still finished.
	app.AI.Painters = []ai.Painter{spare}
	app.AI.Reviewer = reviewer(func(bool) bool { return false })
	path = generate(app, guru, 3, "Air mengalir ke tempat rendah.")
	app.Work()
	guru.Get(path).OK().Is("status", "ready").Is("pictures.0", false)
	if len(spare.tasks) != 3 {
		t.Fatalf("%d drawings", len(spare.tasks))
	}
}

func TestCaptionedFigureIsUsed(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	app.AI.Writer = &script{answer: func(int, ai.Request) (json.RawMessage, error) {
		return json.RawMessage(`{"title":"Paru-paru","sections":[{"heading":"Paru-paru: tempat bertukar udara","paragraphs":["Paru-paru ada sepasang."]}],
			"quiz":[{"question":"Berapa jumlah paru-paru?","options":["Sepasang","Tiga","Lima"],"answerIndex":0,"explanation":"Paru-paru berjumlah sepasang.","sectionIndex":0}]}`), nil
	}}
	app.AI.Painters = []ai.Painter{&painter{answer: func(int, string, func(string) error) ([]byte, error) {
		t.Error("the file already has this picture")
		return nil, nil
	}}}
	guru.Upload("/materials", map[string]string{"id": id(1), "title": "Sistem Pernapasan"}, "napas.pdf", lessonPDF(t)).OK()
	path := "/media/" + draft(guru, id(1)).OK().Str("id")
	guru.Post(path+"/generation", nil).OK()
	app.Work()
	guru.Get(path).OK().Is("pictures.0", true)
	if r := guru.Get(path + "/pictures/0").OK(); r.Header.Get("Content-Type") != "image/jpeg" {
		t.Fatal(r.Header)
	}
}

func TestSlidesAndNewPictures(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	path := generateOf(app, guru, "slides", 1, "Air laut menguap. Uap naik ke langit. Uap menjadi awan. Awan menurunkan hujan.")
	app.Work()
	done := guru.Get(path).OK().Is("status", "ready").Is("slides.slides.0.points.0", "Air laut menguap.").Is("redraws", 3)
	if done.Len("slides.slides") != 2 {
		t.Fatalf("%s", done.Raw)
	}
	at := done.Str("generatedAt")
	picture := func() string { return string(guru.Get(path + "/pictures/0").OK().Raw) }
	first := picture()
	redraw := path + "/pictures/0/redraw"

	other := app.PaidGuru("Pak Lain", "lain@example.test")
	other.Post(redraw, nil).Fails(404, "MEDIA_NOT_FOUND")
	guru.Post(path+"/pictures/9/redraw", nil).Fails(404, "MEDIA_NOT_FOUND")

	// The slides stay open while a picture is drawn again, and a second press does not order another one.
	app.AI.Painters = []ai.Painter{&painter{answer: func(int, string, func(string) error) ([]byte, error) { return []byte("gambar baru"), nil }}}
	guru.Post(redraw, nil).OK().Is("status", "queued")
	guru.Post(redraw, nil).OK()
	guru.Get(path).OK().Is("slides.title", "Materi").Is("redrawing", 0).Is("redraws", 2)
	if picture() != first || guru.Get("/media?kind=slides&tab=ready").OK().Len("items") != 1 {
		t.Fatal("the old picture has to stay until the new one is there")
	}
	app.Work()
	guru.Get(path).OK().Is("status", "ready").Is("redrawing", "").Is("generatedAt", at)
	if picture() != "gambar baru" || app.Count(`select count(*) from ai_units where not released`) != 2 {
		t.Fatal("one new picture should have taken one unit")
	}

	// A failure gives the unit and the chance back, and shows why.
	app.AI.Painters = []ai.Painter{ai.Fixture().Painters[0]}
	app.AI.Writer = refusing{}
	guru.Post(redraw, nil).OK()
	app.Work()
	guru.Get(path).OK().Is("status", "ready").Is("problem.code", ai.Denied).Is("redraws", 2).Is("redrawing", "")
	if picture() != "gambar baru" || app.Count(`select count(*) from ai_units where not released`) != 2 {
		t.Fatal("a failed drawing changed something")
	}

	app.AI.Writer = ai.Fixture().Writer
	for range 2 {
		guru.Post(redraw, nil).OK()
		app.Work()
	}
	guru.Get(path).OK().Is("problem", "").Is("redraws", 0)
	guru.Post(redraw, nil).Fails(409, "PICTURE_LIMIT")
}

type refusing struct{}

func (refusing) Write(context.Context, ai.Request) (json.RawMessage, []ai.Usage, error) {
	return nil, nil, &ai.Error{Code: ai.Denied}
}

// studioMusic counts what costs credits, and is slow or unclear on request.
type studioMusic struct {
	ai.Musician
	orders, alignments, looks int
	order, tracks             error
}

func (m *studioMusic) Order(ctx context.Context, title, lyrics string) (string, ai.Usage, error) {
	m.orders++
	if m.order != nil {
		return "", ai.Usage{Provider: "uji", Model: "uji"}, m.order
	}
	return m.Musician.Order(ctx, title, lyrics)
}

func (m *studioMusic) Tracks(ctx context.Context, task string) ([]ai.Track, ai.Usage, error) {
	m.looks++
	if m.tracks != nil {
		return nil, ai.Usage{Provider: "uji", Model: "uji", Task: task}, m.tracks
	}
	return m.Musician.Tracks(ctx, task)
}

func (m *studioMusic) Align(ctx context.Context, task, track string) ([]ai.Word, ai.Usage, error) {
	m.alignments++
	return m.Musician.Align(ctx, task, track)
}

func TestSongIsOrderedOnce(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	music := &studioMusic{Musician: ai.Fixture().Musician, tracks: &ai.Error{Code: ai.Pending, Wait: time.Hour}}
	app.AI.Musician = music
	soon := func() { app.Exec(`update media set run_after = now()`) }

	path := generateOf(app, guru, "song", 1, "Air laut menguap karena panas matahari.")
	for range 12 {
		app.Work()
		soon()
	}
	guru.Get(path).OK().Is("status", "queued").Is("waiting", false)
	music.tracks = nil
	app.Work()
	done := guru.Get(path).OK().Is("status", "ready").Is("song.versions.1.number", 2)
	if music.orders != 1 || music.alignments != 2 || music.looks != 13 {
		t.Fatalf("%+v", music)
	}
	if done.Len("song.versions.0.cues") != 8 {
		t.Fatalf("%s", done.Raw)
	}
	r := guru.Get(path + "/songs/2").OK()
	if r.Header.Get("Content-Type") != "audio/mpeg" || r.Header.Get("Accept-Ranges") != "bytes" || !strings.Contains(r.Header.Get("Cache-Control"), "private") {
		t.Fatal(r.Header)
	}
	guru.Get(path+"/songs/3").Fails(404, "MEDIA_NOT_FOUND")
	app.PaidGuru("Pak Lain", "lain@example.test").Get(path+"/songs/1").Fails(404, "MEDIA_NOT_FOUND")

	// A clear no can be tried again. After an unclear answer nobody orders again, because it may be paid already.
	music.order = &ai.Error{Code: ai.Denied}
	path = generateOf(app, guru, "song", 2, "Uap air menjadi awan di langit.")
	app.Work()
	guru.Get(path).OK().Is("problem.code", ai.Denied)
	music.order = &ai.Error{Code: ai.Unknown}
	for range 2 {
		guru.Post(path+"/generation", nil).OK()
		app.Work()
		guru.Get(path).OK().Is("status", "failed").Is("problem.code", ai.Unknown)
	}
	if music.orders != 3 {
		t.Fatalf("%d orders", music.orders)
	}

	// A recording that failed starts over with new lyrics.
	music.order, music.tracks = nil, &ai.Error{Code: ai.Refused}
	path = generateOf(app, guru, "song", 3, "Hujan turun dari awan yang berat.")
	app.Work()
	guru.Get(path).OK().Is("status", "failed").Is("problem.code", ai.Invalid)
	music.tracks = nil
	guru.Post(path+"/generation", nil).OK()
	app.Work()
	guru.Get(path).OK().Is("status", "ready")

	app.AI.Musician = nil
	upload(guru, 4, "Materi", "Air mengalir ke laut.").OK()
	guru.Post("/media/"+draftOf(guru, "song", id(4)).OK().Str("id")+"/generation", nil).Fails(503, ai.Off)
}

func TestVisual(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	path := generateOf(app, guru, "visual", 1, "Sistem pernapasan manusia. Paru-paru berada di rongga dada. Alveolus menukar gas dengan darah.")
	app.Work()
	done := guru.Get(path).OK().Is("status", "ready").Is("visual.kind", "respiratory").Is("visual.parts.1.id", "alveoli")
	if strings.Contains(string(done.Raw), "evidence") {
		t.Fatalf("%s", done.Raw)
	}

	// A topic without a model ends with a reason, and does not use up the allowance.
	path = generateOf(app, guru, "visual", 2, "Puisi memiliki bait dan rima yang indah.")
	app.Work()
	guru.Get(path).OK().Is("status", "failed").Is("problem.code", "VISUAL_UNSUPPORTED")
	if n := app.Count(`select count(*) from ai_units where not released`); n != 1 {
		t.Fatalf("%d units taken", n)
	}
}
