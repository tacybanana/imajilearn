package studio_test

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

const lungs = "Paru-paru adalah organ utama pernapasan manusia. Udara masuk melalui hidung menuju trakea. Trakea bercabang menjadi bronkus. Alveolus menjadi tempat pertukaran oksigen dengan darah. Diafragma membantu gerakan napas."

func worksheetInput(n int, kind string, count int, more fields) fields {
	body := fields{"type": kind, "difficulty": "mixed", "count": count, "template": "", "illustrated": false, "wordBank": false, "instruction": "", "notes": "", "picture": ""}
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

func at(body fields, path ...any) any {
	var v any = body
	for _, p := range path {
		switch p := p.(type) {
		case string:
			v = v.(fields)[p]
		case int:
			v = v.([]any)[p]
		}
	}
	return v
}

func TestWorksheetSettings(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	for name, in := range map[string]fields{
		"no source":          worksheetInput(1, "matching", 6, fields{"sources": []any{}}),
		"empty text":         worksheetInput(1, "matching", 6, fields{"sources": []any{fields{"text": " \n"}}}),
		"two sources":        worksheetInput(1, "matching", 6, fields{"sources": []any{fields{"text": "a"}, fields{"text": "b"}}}),
		"too many":           worksheetInput(1, "matching", 11, nil),
		"template missing":   worksheetInput(1, "foldable", 3, nil),
		"template elsewhere": worksheetInput(1, "matching", 6, fields{"template": "flap3"}),
		"panels of flap3":    worksheetInput(1, "foldable", 4, fields{"template": "flap3"}),
		"unknown type":       worksheetInput(1, "essay", 4, nil),
	} {
		if r := guru.Post("/worksheets", in); r.Status != 422 {
			t.Errorf("%s: %d %s", name, r.Status, r.Raw)
		}
	}
	guru.Post("/worksheets", worksheetInput(2, "foldable", 5, fields{"template": "accordion"})).OK().
		Is("title", "Lipat-lipatan · Pernapasan").Is("variety", "accordion").Is("items", 5).Is("status", "draft")
	// Settings that mean nothing for the type are dropped, and so is content sent along.
	made := guru.Post("/worksheets", worksheetInput(3, "matching", 6, fields{"illustrated": true, "wordBank": true, "picture": "ready", "matching": fields{"pairs": []any{}}})).OK()
	made.Is("body.illustrated", false).Is("body.wordBank", false).Is("body.picture", "")
	if strings.Contains(string(made.Raw), "pairs") {
		t.Fatalf("%s", made.Raw)
	}
	// Before there is content, only the title and the subject can change.
	guru.Do("PUT", "/worksheets/"+id(3), edit(made, func(body fields) { body["instruction"] = "x" })).OK().Is("body.instruction", "")
}

func TestEveryWorksheetIsFilledAndEdited(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	other := app.PaidGuru("Pak Lain", "lain@example.test")
	tests := []struct {
		kind, template string
		count          int
		bad            map[string]func(body fields)
	}{
		{"foldable", "flipBook", 3, map[string]func(fields){
			"one panel":  func(b fields) { at(b, "foldable").(fields)["panels"] = at(b, "foldable", "panels").([]any)[:1] },
			"long title": func(b fields) { at(b, "foldable", "panels", 0).(fields)["frontTitle"] = strings.Repeat("a", 41) },
			"long text":  func(b fields) { at(b, "foldable", "panels", 0).(fields)["insideText"] = strings.Repeat("a", 141) },
		}},
		{"matching", "", 6, map[string]func(fields){
			"same twice": func(b fields) { at(b, "matching", "pairs", 1).(fields)["left"] = at(b, "matching", "pairs", 0, "left") },
			"empty":      func(b fields) { at(b, "matching", "pairs", 1).(fields)["right"] = " " },
		}},
		{"labeling", "", 5, map[string]func(fields){
			"no answer": func(b fields) { at(b, "labeling", "labels", 1).(fields)["answer"] = "" },
		}},
		{"observation", "", 3, map[string]func(fields){
			"short row":   func(b fields) { at(b, "observation").(fields)["examples"] = []any{[]any{"satu"}} },
			"no question": func(b fields) { at(b, "observation").(fields)["questions"] = []any{} },
		}},
		{"crossword", "", 8, map[string]func(fields){
			"nothing fits": func(b fields) {
				at(b, "crossword").(fields)["entries"] = []any{fields{"id": "1", "answer": "12", "clue": "", "evidence": ""}}
			},
		}},
	}
	for n, test := range tests {
		t.Run(test.kind, func(t *testing.T) {
			path := "/worksheets/" + id(n+1)
			guru.Post("/worksheets", worksheetInput(n+1, test.kind, test.count, fields{"template": test.template})).OK()
			guru.Post(path+"/generation", fields{"version": 1}).OK().Is("status", "queued")
			app.Work()
			done := guru.Get(path).OK().Is("status", "ready").Is("items", test.count).Is("body.instruction", "Kerjakan lembar ini dengan teliti.")
			for name, change := range test.bad {
				if r := guru.Do("PUT", path, edit(done, change)); r.Status != 422 {
					t.Errorf("%s: %d %s", name, r.Status, r.Raw)
				}
			}
			guru.Do("PUT", path, edit(done, func(b fields) { b["type"], b["matching"], b["labeling"] = "matching", fields{"pairs": []any{}}, nil })).Fails(422, "VALIDATION_FAILED")
			guru.Do("PUT", path, edit(done, func(b fields) { b["instruction"], b["notes"], b["picture"] = " ", " Catatan ", "ready" })).
				OK().Is("version", done.At("version").(float64)+1).Is("body.notes", "Catatan").Is("body.picture", "").Is("body.type", test.kind)
			if guru.Get(path).Str("body.instruction") == "" {
				t.Error("an empty instruction falls back to the usual one")
			}
			other.Get(path).Fails(404, "DOCUMENT_NOT_FOUND")
			other.Get(path+"/picture").Fails(404, "DOCUMENT_NOT_FOUND")
		})
	}
	guru.Get("/exams").OK().Is("items.0", "")
	if n := guru.Get("/worksheets").OK().Len("items"); n != len(tests) {
		t.Fatal(n)
	}
}

func TestCrosswordIsLaidByTheServer(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	guru.Post("/worksheets", worksheetInput(1, "crossword", 6, nil)).OK()
	guru.Post("/worksheets/"+id(1)+"/generation", fields{"version": 1}).OK()
	app.Work()
	done := guru.Get("/worksheets/"+id(1)).OK().Is("items", 6)
	if done.Len("body.crossword.spares") == 0 {
		t.Fatalf("no spare words: %s", done.Raw)
	}
	// A spare word that the teacher takes is no suggestion any more, and a word that crosses nothing is named.
	saved := guru.Do("PUT", "/worksheets/"+id(1), edit(done, func(b fields) {
		c := at(b, "crossword").(fields)
		c["grid"] = fields{"width": 1, "height": 1, "words": []any{}, "leftovers": []any{}}
		c["entries"] = append(c["entries"].([]any), at(c, "spares", 0), fields{"id": "z", "answer": "Zzz", "clue": "", "evidence": ""})
	})).OK().Is("body.crossword.grid.leftovers.0.id", "z").Is("body.crossword.grid.leftovers.0.reason", "noFit")
	if saved.Len("body.crossword.spares") != done.Len("body.crossword.spares")-1 || saved.Len("body.crossword.grid.words") < 6 {
		t.Fatalf("%s", saved.Raw)
	}
	entry := func(id, answer string) fields { return fields{"id": id, "answer": answer, "clue": "", "evidence": ""} }
	guru.Post("/worksheets/crossword", fields{"entries": []any{entry("a", "Paru"), entry("b", "Udara")}}).OK().Is("words.0.number", 1).Is("leftovers.0", "")
	guru.Post("/worksheets/crossword", fields{"entries": []any{}}).OK().Is("width", 0)
}

func TestWorksheetPicture(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	path := "/worksheets/" + id(1)
	guru.Post("/worksheets", worksheetInput(1, "labeling", 4, fields{"illustrated": true, "wordBank": true})).OK()

	texts := 0
	app.AI.Writer = &script{answer: func(int, ai.Request) (json.RawMessage, error) { texts++; return nil, nil }}
	painter := &flakyPainter{}
	app.AI.Painters = []ai.Painter{painter}
	guru.Post(path+"/generation", fields{"version": 1}).OK()
	app.Work()
	// The text is there already while the picture waits for the service.
	guru.Get(path).OK().Is("status", "queued").Is("done", 1).Is("body.picture", "").Is("body.labeling.labels.3.answer", "Bagian 4")
	guru.Get(path+"/picture").Fails(404, "DOCUMENT_NOT_FOUND")
	guru.Post("/worksheets", worksheetInput(4, "labeling", 4, fields{"illustrated": true})).OK()
	guru.Post("/worksheets/"+id(4)+"/generation", fields{"version": 1}).OK()
	for range 3 {
		app.Work()
		app.Exec(`update documents set run_after = now() where id = $1 and status = 'queued'`, id(4))
	}
	guru.Get("/worksheets/"+id(4)).OK().Is("status", "ready").Is("body.picture", "failed")
	texts--
	painter.up = true
	app.Exec(`update documents set run_after = now()`)
	app.Work()
	ready := guru.Get(path).OK().Is("status", "ready").Is("body.picture", "ready")
	if texts != 1 {
		t.Fatalf("the text was paid %d times", texts)
	}
	if r := guru.Get(path + "/picture").OK(); r.Header.Get("Content-Type") != "image/png" {
		t.Fatal(r.Header)
	}
	guru.Post(path+"/copies", fields{"id": id(2)}).OK().Is("body.picture", "ready")
	guru.Get("/worksheets/" + id(2) + "/picture").OK()

	// A new try that fails leaves what was there.
	app.AI.Writer = &script{answer: func(int, ai.Request) (json.RawMessage, error) { return nil, &ai.Error{Code: ai.Denied} }}
	guru.Post(path+"/generation", fields{"version": ready.At("version")}).OK()
	app.Work()
	guru.Get(path).OK().Is("status", "ready").Is("problem.code", ai.Denied).Is("body.picture", "ready")
	guru.Get(path + "/picture").OK()

	// Without a painter the sheet prints an empty frame.
	app.AI.Writer, app.AI.Painters = ai.Fixture().Writer, nil
	guru.Post("/worksheets", worksheetInput(3, "foldable", 3, fields{"template": "flap3", "illustrated": true})).OK()
	guru.Post("/worksheets/"+id(3)+"/generation", fields{"version": 1}).OK()
	app.Work()
	guru.Get("/worksheets/"+id(3)).OK().Is("status", "ready").Is("body.picture", "failed").Is("problem", "")
	guru.Do("DELETE", path+"?version="+guru.Get(path).Str("version"), nil).OK()
	guru.Get(path+"/picture").Fails(404, "DOCUMENT_NOT_FOUND")
}

// flakyPainter is overloaded until it is up.
type flakyPainter struct{ up bool }

func (p *flakyPainter) Paint(ctx context.Context, prompt, task string, note func(string) error) ([]byte, ai.Usage, error) {
	if !p.up {
		return nil, ai.Usage{Provider: "fixture", Model: "fixture"}, &ai.Error{Code: ai.Busy, Wait: time.Minute}
	}
	return ai.Fixture().Painters[0].Paint(ctx, prompt, task, note)
}

func TestWorksheetAnswersAreChecked(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Bu Rani", "rani@example.test")
	guru.Post("/worksheets", worksheetInput(1, "labeling", 3, nil)).OK()
	var corrections []string
	app.AI.Writer = &script{answer: func(call int, r ai.Request) (json.RawMessage, error) {
		raw, _, err := ai.Fixture().Writer.Write(context.Background(), r)
		_, fix, _ := strings.Cut(r.System, "Perbaikan: ")
		corrections = append(corrections, fix)
		switch call {
		case 1:
			return json.RawMessage(strings.Replace(string(raw), "Letaknya di urutan 1", "Bagian 1 di urutan 1", 1)), err
		case 2:
			return json.RawMessage(strings.Replace(string(raw), "Bagian 2", "Bagian 1", 1)), err
		}
		return raw, err
	}}
	guru.Post("/worksheets/"+id(1)+"/generation", fields{"version": 1}).OK()
	app.Work()
	guru.Get("/worksheets/"+id(1)).OK().Is("status", "ready")
	if len(corrections) != 3 || !strings.HasPrefix(corrections[1], "clue") || !strings.HasPrefix(corrections[2], "labels.1.answer") {
		t.Fatalf("%q", corrections)
	}
}
