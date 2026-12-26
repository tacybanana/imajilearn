package studio_test

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

type fields = map[string]any

func examInput(n int, more fields) fields {
	body := fields{"type": "daily", "semester": 1, "minutes": 60, "difficulty": "mixed", "counts": fields{"multipleChoice": 5, "shortAnswer": 1, "essay": 1},
		"summary": "Air laut menguap karena panas matahari. Uap air menjadi awan di langit.", "header": fields{"school": "", "district": "", "subject": "", "grade": "", "semester": "", "minutes": ""}, "questions": []any{}}
	in := fields{"id": id(n), "title": "", "subject": "IPAS", "grade": 4, "sources": []any{}, "body": body}
	for key, value := range more {
		if _, top := in[key]; top {
			in[key] = value
		} else {
			body[key] = value
		}
	}
	return in
}

func edit(r *apitest.Response, change func(body fields)) fields {
	var v fields
	_ = json.Unmarshal(r.Raw, &v)
	change(v["body"].(fields))
	return fields{"version": v["version"], "title": v["title"], "subject": v["subject"], "grade": v["grade"], "body": v["body"]}
}

func question(body fields, n int) fields { return body["questions"].([]any)[n].(fields) }

func TestExamIsPreparedAndFilled(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.PaidSchool("SD Contoh", "admin@example.test")
	guru := app.Join(admin, "Bu Rani", "rani@example.test", "TEACHER")
	guru.Upload("/materials", map[string]string{"id": id(1), "title": "Sistem Pernapasan"}, "napas.pdf", lessonPDF(t)).OK()

	guru.Post("/exams", examInput(10, fields{"summary": " "})).Fails(422, "VALIDATION_FAILED")
	guru.Post("/exams", examInput(10, fields{"subject": " "})).Fails(422, "VALIDATION_FAILED")
	guru.Post("/exams", examInput(10, fields{"counts": fields{"multipleChoice": 50, "shortAnswer": 31, "essay": 0}})).Fails(422, "VALIDATION_FAILED")
	made := guru.Post("/exams", examInput(10, fields{"sources": []any{fields{"materialId": id(1), "pages": []int{3}}}})).OK()
	guru.Post("/exams", examInput(10, nil)).OK().Is("sources.0.title", "Bab 3 Paru-paru")
	made.Is("title", "Ulangan Harian · IPAS").Is("body.header.school", "SD Contoh").Is("status", "draft").Is("items", 7)
	if made.Len("body.questions") != 7 || made.Len("body.questions.0.options") != 4 || made.Str("body.questions.0.score") != "15" || made.Str("body.questions.6.score") != "14" {
		t.Fatalf("%s", made.Raw)
	}
	var levels []string
	for i := range 7 {
		levels = append(levels, made.Str(fmt.Sprintf("body.questions.%d.difficulty", i)))
	}
	if strings.Join(levels, " ") != "easy easy medium medium medium medium hard" {
		t.Fatal(levels)
	}

	// What a teacher wrote alone stays, and AI fills the rest.
	path := "/exams/" + id(10)
	mine := guru.Do("PUT", path, edit(made, func(body fields) {
		question(body, 0)["prompt"] = "Soal buatan guru?"
		body["type"], body["summary"] = "final", "diganti"
	})).OK().Is("version", 2).Is("body.type", "daily")
	guru.Do("PUT", path, edit(made, func(fields) {})).Fails(409, "VERSION_CONFLICT")
	for name, change := range map[string]func(body fields){
		"question removed": func(body fields) { body["questions"] = body["questions"].([]any)[1:] },
		"other form":       func(body fields) { question(body, 0)["form"] = "essay" },
		"unknown answer":   func(body fields) { question(body, 0)["answer"] = "E" },
		"odd score":        func(body fields) { question(body, 0)["score"] = 1.3 },
	} {
		if r := guru.Do("PUT", path, edit(mine, change)); r.Status != 422 {
			t.Errorf("%s: %d", name, r.Status)
		}
	}
	guru.Post(path+"/generation", fields{"version": 1}).Fails(409, "VERSION_CONFLICT")
	guru.Post(path+"/generation", fields{"version": 2}).OK().Is("status", "queued")
	guru.Post(path+"/generation", fields{"version": 2}).OK()
	guru.Do("PUT", path, edit(mine, func(fields) {})).Fails(409, "DOCUMENT_BUSY")
	app.Work()
	done := guru.Get(path).OK().Is("status", "ready").Is("body.questions.0.prompt", "Soal buatan guru?").Is("body.questions.0.answer", "").Is("body.questions.1.answer", "A").Is("body.questions.6.level", "C2")
	if !strings.Contains(string(done.Raw), "alveolus") || app.Count(`select count(*) from ai_units`) != 1 {
		t.Fatalf("%s", done.Raw)
	}
	guru.Get("/exams").OK().Is("items.0.variety", "daily").Is("items.0.items", 7).Is("limit", 20)

	guru.Post(path+"/copies", fields{"id": id(11)}).OK().Is("title", "Ulangan Harian · IPAS (salinan)").Is("status", "ready").Is("version", 1)
	again := guru.Post(path+"/copies", fields{"id": id(12), "variant": "remedial"}).OK().Is("title", "Remedial · IPAS").Is("body.type", "remedial")
	if again.Str("body.questions.0.id") == done.Str("body.questions.0.id") {
		t.Fatal("a copy shares its questions")
	}

	other := app.PaidGuru("Pak Lain", "lain@example.test")
	other.Get(path).Fails(404, "DOCUMENT_NOT_FOUND")
	other.Post(path+"/copies", fields{"id": id(20)}).Fails(404, "DOCUMENT_NOT_FOUND")
	other.Do("DELETE", path+"?version="+done.Str("version"), nil).Fails(404, "DOCUMENT_NOT_FOUND")
	other.Post("/exams", examInput(10, nil)).Fails(404, "DOCUMENT_NOT_FOUND")
	other.Post("/exams", examInput(21, fields{"sources": []any{fields{"materialId": id(1)}}})).Fails(404, "MATERIAL_NOT_FOUND")
	admin.Get("/exams").OK().Is("items.0", "")

	// The material can go, and the paper still knows its source.
	guru.Do("DELETE", "/materials/"+id(1)+"?version=1", nil).OK()
	guru.Get(path).OK().Is("sources.0.title", "Bab 3 Paru-paru")
	guru.Do("DELETE", path+"?version="+done.Str("version"), nil).OK()
	guru.Get(path).Fails(404, "DOCUMENT_NOT_FOUND")

	app.Exec(`update subscriptions set active_until = now() - interval '30 days'`)
	guru.Get("/exams/" + id(11)).OK()
	guru.Post("/exams", examInput(30, nil)).Fails(403, "PLAN_REQUIRED")
}

func TestExamAnswersAreChecked(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	guru.Post("/exams", examInput(1, fields{"grade": 1, "counts": fields{"multipleChoice": 6, "shortAnswer": 0, "essay": 0}})).OK()
	path := "/exams/" + id(1)
	call := 0
	app.AI.Writer = &script{answer: func(_ int, r ai.Request) (json.RawMessage, error) {
		raw, _, err := ai.Fixture().Writer.Write(context.Background(), r)
		call++
		switch text := string(raw); call {
		case 1:
			return json.RawMessage(strings.Replace(text, `"answer":"A"`, `"answer":"D"`, 1)), err
		case 2:
			if !strings.Contains(r.System, "3 pilihan") {
				t.Errorf("the correction does not name the problem: %s", r.System)
			}
			return json.RawMessage(strings.Replace(text, `Soal 2.`, `Soal 1.`, 1)), err
		case 3:
			return json.RawMessage(strings.Replace(text, `["Air`, `["A. Air`, 1)), err
		case 4:
			return nil, &ai.Error{Code: ai.Denied}
		}
		return raw, err
	}}
	guru.Post(path+"/generation", fields{"version": 1}).OK()
	app.Work()
	// The first five questions are kept although the sixth never came.
	half := guru.Get(path).OK().Is("status", "failed").Is("problem.code", ai.Denied)
	if o := half.Str("body.questions.0.options.0"); !strings.HasPrefix(o, "Air") {
		t.Fatal(o)
	}
	half.Is("body.questions.5.prompt", "")
	guru.Post(path+"/generation", fields{"version": half.At("version")}).OK()
	app.Work()
	guru.Get(path).OK().Is("status", "ready").Is("body.questions.5.answer", "A")
	if call != 5 {
		t.Fatalf("%d requests", call)
	}
}

func TestStoppingAnExam(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	guru.Post("/exams", examInput(1, nil)).OK()
	path := "/exams/" + id(1)
	units := func() int { return app.Count(`select count(*) from ai_units where not released`) }

	guru.Post(path+"/generation", fields{"version": 1}).OK()
	guru.Do("DELETE", path+"/generation", nil).OK().Is("status", "draft")
	if n := app.Work(); n != 0 || units() != 0 {
		t.Fatalf("a stopped job ran %d times and took %d units", n, units())
	}

	// Stopped after the first part: that part stays, and the late answer to the second one is thrown away.
	app.AI.Writer = &script{answer: func(call int, _ ai.Request) (json.RawMessage, error) {
		if call == 2 {
			guru.Do("DELETE", path+"/generation", nil).OK()
		}
		return nil, nil
	}}
	guru.Post(path+"/generation", fields{"version": 1}).OK()
	app.Work()
	guru.Get(path).OK().Is("status", "draft").Is("body.questions.0.answer", "A").Is("body.questions.6.answer", "")
	if units() != 1 {
		t.Fatal("work that was done counts")
	}
}

func TestExamLibraryIsLimited(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	for n := range 20 {
		guru.Post("/exams", examInput(n+1, nil)).OK()
	}
	guru.Post("/exams", examInput(99, nil)).Fails(409, "DOCUMENT_LIMIT")
	guru.Post("/exams/"+id(1)+"/copies", fields{"id": id(99)}).Fails(409, "DOCUMENT_LIMIT")
	// A repeated request for one that exists is no new paper.
	guru.Post("/exams", examInput(20, nil)).OK()
}
