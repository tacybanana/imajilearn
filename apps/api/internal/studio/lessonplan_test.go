package studio_test

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

func planInput(n int, more fields) fields {
	body := fields{"semester": 1, "periods": 2, "minutes": 35, "meetings": 1, "attachments": []any{}, "year": 0, "school": "", "teacher": ""}
	in := fields{"id": id(n), "title": "", "subject": "IPAS", "grade": 5, "sources": []any{fields{"title": "Pernapasan", "text": lungs}}, "body": body}
	for key, value := range more {
		if _, top := in[key]; top {
			in[key] = value
		} else {
			body[key] = value
		}
	}
	return in
}

func TestLessonPlanIsWrittenWithItsPapers(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.PaidSchool("SD Contoh", "admin@example.test")
	guru := app.Join(admin, "Bu Rani", "rani@example.test", "TEACHER")
	other := app.PaidGuru("Pak Lain", "lain@example.test")
	for n := 1; n <= 4; n++ {
		guru.Post("/worksheets", worksheetInput(n, "matching", 6, fields{"title": "LKPD " + string(rune('0'+n))})).OK()
	}
	guru.Post("/exams", examInput(5, nil)).OK()
	other.Post("/exams", examInput(6, nil)).OK()
	paper := func(kind string, n int) fields { return fields{"kind": kind, "id": id(n), "title": "judul dari klien"} }

	guru.Post("/lesson-plans", planInput(10, fields{"sources": []any{}})).Fails(422, "VALIDATION_FAILED")
	guru.Post("/lesson-plans", planInput(10, fields{"minutes": 20})).Fails(422, "VALIDATION_FAILED")
	guru.Post("/lesson-plans", planInput(10, fields{"attachments": []any{paper("exam", 6)}})).Fails(404, "DOCUMENT_NOT_FOUND")
	guru.Post("/lesson-plans", planInput(10, fields{"attachments": []any{paper("exam", 1)}})).Fails(404, "DOCUMENT_NOT_FOUND")
	guru.Post("/lesson-plans", planInput(10, fields{"attachments": []any{paper("worksheet", 1), paper("worksheet", 2), paper("worksheet", 3), paper("worksheet", 4)}})).Fails(422, "VALIDATION_FAILED")
	made := guru.Post("/lesson-plans", planInput(10, fields{"attachments": []any{paper("exam", 5), paper("worksheet", 1)}, "school": "Sekolah Palsu", "teacher": "Orang Lain"})).OK()
	made.Is("title", "Modul Ajar · Pernapasan").Is("variety", "1").Is("body.attachments.0.title", "LKPD 1").Is("body.attachments.1.title", "Ulangan Harian · IPAS").
		Is("body.school", "SD Contoh").Is("body.teacher", "Bu Rani")

	path := "/lesson-plans/" + id(10)
	guru.Post(path+"/generation", fields{"version": 1}).OK().Is("status", "queued")
	app.Work()
	done := guru.Get(path).OK().Is("status", "ready").Is("body.content.dimensions.0", "PENALARAN_KRITIS").Is("body.teacher", "Bu Rani")

	content := func(body fields) fields { return body["content"].(fields) }
	for name, change := range map[string]func(body fields){
		"no content":        func(b fields) { delete(b, "content") },
		"no outcome":        func(b fields) { content(b)["outcome"] = " " },
		"no steps":          func(b fields) { content(b)["support"] = []any{" "} },
		"unknown dimension": func(b fields) { content(b)["dimensions"] = []any{"KEBERANIAN"} },
		"dimension twice":   func(b fields) { content(b)["dimensions"] = []any{"KESEHATAN", "KESEHATAN"} },
		"long step":         func(b fields) { content(b)["closing"] = []any{strings.Repeat("a", 301)} },
	} {
		if r := guru.Do("PUT", path, edit(done, change)); r.Status != 422 {
			t.Errorf("%s: %d %s", name, r.Status, r.Raw)
		}
	}
	// A deleted worksheet stays named in the plan, and empty lines are dropped.
	guru.Do("DELETE", "/worksheets/"+id(1)+"?version=1", nil).OK()
	saved := guru.Do("PUT", path, edit(done, func(b fields) {
		content(b)["opening"] = []any{" Salam ", "", "Apersepsi"}
		b["year"], b["school"] = 1999, "x"
	})).OK().Is("body.content.opening.0", "Salam").Is("body.attachments.0.title", "LKPD 1").Is("body.school", "SD Contoh")
	if saved.Len("body.content.opening") != 2 || saved.Str("body.year") == "1999" {
		t.Fatalf("%s", saved.Raw)
	}
	other.Get(path).Fails(404, "DOCUMENT_NOT_FOUND")
	admin.Get(path).Fails(404, "DOCUMENT_NOT_FOUND")
	guru.Post(path+"/copies", fields{"id": id(11)}).OK().Is("body.attachments.0.title", "LKPD 1").Is("status", "ready")
}

func TestLessonPlanAnswersAreChecked(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	guru.Post("/lesson-plans", planInput(1, nil)).OK().Is("body.school", "")
	var last string
	app.AI.Writer = &script{answer: func(call int, r ai.Request) (json.RawMessage, error) {
		raw, _, err := ai.Fixture().Writer.Write(context.Background(), r)
		last = r.System
		if call == 1 {
			return json.RawMessage(strings.Replace(string(raw), "PENALARAN_KRITIS", "Penalaran Kritis", 1)), err
		}
		return raw, err
	}}
	guru.Post("/lesson-plans/"+id(1)+"/generation", fields{"version": 1}).OK()
	app.Work()
	guru.Get("/lesson-plans/"+id(1)).OK().Is("status", "ready")
	if !strings.Contains(last, "Perbaikan: dimensions.0") {
		t.Fatal(last)
	}
}
