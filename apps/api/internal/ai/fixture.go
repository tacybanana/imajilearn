package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"hash/fnv"
	"image"
	"image/color"
	"image/png"
	"regexp"
	"slices"
	"strings"
)

// Fixture answers without any service. Development and tests use it, so nobody pays for trying a button.
func Fixture() *Kit {
	return &Kit{Writer: fixtureWriter{}, Painters: []Painter{fixturePainter{}}, Musician: &fixtureMusician{}}
}

type fixtureWriter struct{}

func (fixtureWriter) Write(_ context.Context, r Request) (json.RawMessage, []Usage, error) {
	used := []Usage{{Provider: "fixture", Model: "fixture"}}
	raw, err := json.Marshal(r.Data)
	if err != nil {
		return nil, used, err
	}
	var data struct{ Title, Text string }
	if err := json.Unmarshal(raw, &data); err != nil {
		return nil, used, err
	}
	switch r.Feature {
	case "exam":
		out, err := fixtureExam(raw)
		return out, used, err
	case "worksheet":
		out, err := fixtureWorksheet(raw)
		return out, used, err
	case "lesson_plan":
		out, err := json.Marshal(fixturePlan(data.Title, sentences(data.Text)))
		return out, used, err
	}
	answer, ok := fixtures[r.Feature]
	if !ok {
		return nil, used, &Error{Code: Off}
	}
	out, err := json.Marshal(answer(data.Title, sentences(data.Text)))
	return out, used, err
}

var fixtures = map[string]func(title string, facts []string) any{
	"illustration": func(title string, _ []string) any {
		return map[string]any{"figureId": nil, "generate": true, "subject": "one simple classroom object", "composition": "centered, seen from the front", "details": "clear outline and soft colors"}
	},
	"reading": func(title string, facts []string) any {
		var sections []map[string]any
		for i := 0; i < len(facts); i += 2 {
			sections = append(sections, map[string]any{"heading": cut(facts[i], 60), "paragraphs": facts[i:min(i+2, len(facts))]})
		}
		return map[string]any{"title": title, "sections": sections, "quiz": []any{map[string]any{
			"question": "Apa yang dibahas dalam bacaan ini?", "options": []string{title, "Resep masakan", "Aturan permainan"}, "answerIndex": 0,
			"explanation": "Bacaan ini membahas " + title + ".", "sectionIndex": 0,
		}}}
	},
}

func init() {
	fixtures["slides"] = func(title string, facts []string) any {
		var slides []map[string]any
		for i := 0; i < len(facts); i += 3 {
			points := make([]string, 0, 3)
			for _, f := range facts[i:min(i+3, len(facts))] {
				if point := cut(f, 160); !slices.Contains(points, point) {
					points = append(points, point)
				}
			}
			slides = append(slides, map[string]any{"title": cut(facts[i], 60), "points": points})
		}
		return map[string]any{"title": title, "slides": slides}
	}
	fixtures["visual"] = func(title string, facts []string) any {
		about := func(id, words string) map[string]any {
			for _, f := range facts {
				if strings.Contains(strings.ToLower(f), words) {
					return map[string]any{"id": id, "detail": f, "evidence": f}
				}
			}
			return nil
		}
		parts := []any{}
		for _, p := range [][2]string{{"lungs", "paru-paru"}, {"alveoli", "alveol"}} {
			if part := about(p[0], p[1]); part != nil {
				parts = append(parts, part)
			}
		}
		if len(parts) < 2 {
			return map[string]any{"kind": "unsupported"}
		}
		return map[string]any{"kind": "respiratory", "title": title, "parts": parts}
	}
	fixtures["song"] = func(title string, facts []string) any {
		first := cut(facts[0], 90)
		chorus := map[string]any{"type": "chorus", "lines": []string{"Ayo belajar bersama", "Hari ini kita tahu"}}
		return map[string]any{"title": title, "learningPoints": []string{first}, "sections": []any{
			map[string]any{"type": "verse", "lines": []string{"Dengarkan cerita kita", first}}, chorus,
			map[string]any{"type": "verse", "lines": []string{"Kita ulangi sekali lagi", first}}, chorus,
		}}
	}
}

var sentenceEnd = regexp.MustCompile(`[^.!?\n]+[.!?]?`)

func sentences(text string) (out []string) {
	for _, s := range sentenceEnd.FindAllString(text, -1) {
		if s = strings.Join(strings.Fields(s), " "); len(s) > 12 {
			out = append(out, cut(s, 500))
		}
	}
	if len(out) == 0 {
		out = []string{"Materi ini belum memiliki kalimat yang bisa dibaca."}
	}
	return out
}

func cut(s string, limit int) string {
	r := []rune(s)
	return strings.TrimSpace(string(r[:min(len(r), limit)]))
}

type fixturePainter struct{}

// Paint draws a sun over a hill in colors that depend on the prompt.
func (fixturePainter) Paint(_ context.Context, prompt, _ string, _ func(string) error) ([]byte, Usage, error) {
	h := fnv.New32a()
	h.Write([]byte(prompt))
	seed := h.Sum32()
	img := image.NewPaletted(image.Rect(0, 0, 640, 360), color.Palette{
		color.RGBA{255, 246, 224, 255}, color.RGBA{uint8(200 + seed%50), 160, 90, 255}, color.RGBA{110, uint8(140 + seed>>8%60), 120, 255},
	})
	for y := range 360 {
		for x := range 640 {
			dx, dy := x-440, y-120
			switch hill := 250 + (x-320)*(x-320)/900; {
			case y > hill:
				img.SetColorIndex(x, y, 2)
			case dx*dx+dy*dy < 60*60:
				img.SetColorIndex(x, y, 1)
			}
		}
	}
	var out bytes.Buffer
	err := png.Encode(&out, img)
	return out.Bytes(), Usage{Provider: "fixture", Model: "fixture"}, err
}

// fixtureExam answers every slot it was given.
func fixtureExam(raw json.RawMessage) (json.RawMessage, error) {
	var data struct {
		Subject, Summary string
		Sources          []struct{ Text string }
		Slots            []struct {
			Number, OptionCount int
			Form                string
		}
	}
	if err := json.Unmarshal(raw, &data); err != nil {
		return nil, err
	}
	text := data.Summary
	for _, s := range data.Sources {
		text += "\n" + s.Text
	}
	facts := sentences(text)
	questions := []any{}
	for _, slot := range data.Slots {
		fact := cut(facts[(slot.Number-1)%len(facts)], 300)
		q := map[string]any{"number": slot.Number, "prompt": fmt.Sprintf("Soal %d. Apa yang benar menurut materi?", slot.Number), "options": []string{}, "answer": fact,
			"explanation": "Materi menyebutkan: " + fact, "topic": cut(data.Subject, 100), "outcome": "Memahami isi materi.", "indicator": "Siswa menyebutkan fakta dari materi.", "level": "C2", "rubric": ""}
		switch slot.Form {
		case "multipleChoice":
			options := []string{cut(fact, 180), "Pernyataan ini tidak ada di materi.", "Materi menyebutkan sebaliknya.", "Tidak satu pun benar."}
			q["options"], q["answer"] = options[:slot.OptionCount], "A"
		case "essay":
			q["rubric"] = "Skor penuh jika lengkap; setengah jika sebagian; 0 jika salah."
		}
		questions = append(questions, q)
	}
	return json.Marshal(map[string]any{"questions": questions})
}

var longWord = regexp.MustCompile(`[A-Za-z]{4,8}`)

// fixtureWorksheet fills every type from the sentences and the longer words of the text.
func fixtureWorksheet(raw json.RawMessage) (json.RawMessage, error) {
	var data struct {
		Type, Title, Text string
		Count             int
	}
	if err := json.Unmarshal(raw, &data); err != nil {
		return nil, err
	}
	facts := sentences(data.Text)
	fact := func(i, limit int) string { return cut(fmt.Sprintf("%d. %s", i+1, facts[i%len(facts)]), limit) }
	repeat := func(n int, item func(i int) any) (out []any) {
		for i := range n {
			out = append(out, item(i))
		}
		return out
	}
	out := map[string]any{"instruction": "Kerjakan lembar ini dengan teliti.", "notes": "Bahas jawaban bersama siswa.", "picture": "one simple classroom object, centered, soft colors"}
	switch data.Type {
	case "crossword":
		var entries []any
		seen := map[string]bool{}
		for _, w := range longWord.FindAllString(data.Text, -1) {
			if key := strings.ToLower(w); !seen[key] && len(entries) < data.Count {
				seen[key] = true
				entries = append(entries, map[string]any{"answer": w, "clue": fmt.Sprintf("Kata %d huruf dari materi", len(w)), "evidence": fact(0, 200)})
			}
		}
		out["entries"] = entries
	case "foldable":
		out["panels"] = repeat(data.Count, func(i int) any {
			return map[string]any{"frontTitle": fmt.Sprintf("Bagian %d", i+1), "frontPrompt": "Apa isinya?", "insideTitle": "Penjelasan", "insideText": fact(i, 140), "answer": fact(i, 140)}
		})
		out["steps"] = []string{"Gunting garis putus-putus.", "Lipat garis titik-titik.", "Tempel di buku."}
		out["questions"] = []string{"Apa yang kamu temukan?", "Mengapa itu penting?"}
		out["rubric"] = []string{"Isi lengkap.", "Lipatan rapi."}
	case "matching":
		out["pairs"] = repeat(data.Count, func(i int) any {
			return map[string]any{"left": fmt.Sprintf("Pernyataan %d", i+1), "right": fact(i, 120)}
		})
	case "labeling":
		out["title"], out["caption"] = cut(data.Title, 80), fact(0, 200)
		out["labels"] = repeat(data.Count, func(i int) any {
			return map[string]any{"answer": fmt.Sprintf("Bagian %d", i+1), "clue": fmt.Sprintf("Letaknya di urutan %d dari atas", i+1)}
		})
	case "observation":
		out["objective"] = fact(0, 200)
		out["supplies"] = []string{"Pensil", "Buku catatan"}
		out["steps"] = []string{"Amati benda di sekitar kelas.", "Catat hasilnya.", "Bandingkan dengan teman."}
		out["columns"] = []string{"Benda", "Ciri"}
		out["rows"] = 5
		out["examples"] = [][]string{{"Daun", "Hijau"}}
		out["questions"] = repeat(data.Count, func(i int) any {
			return map[string]any{"prompt": fmt.Sprintf("Apa kesimpulan ke-%d?", i+1), "answer": fact(i, 300)}
		})
	}
	return json.Marshal(out)
}

func fixturePlan(title string, facts []string) map[string]any {
	fact := cut(facts[0], 200)
	return map[string]any{
		"topic": cut(title, 120), "outcome": "Siswa memahami " + cut(title, 100) + ".", "objectives": []string{"Menjelaskan isi materi.", "Memberi contoh dari kehidupan sehari-hari."},
		"dimensions": []string{"PENALARAN_KRITIS", "KOLABORASI"}, "questions": []string{"Apa yang sudah kamu ketahui?", "Mengapa hal ini penting?"},
		"opening": []string{"Salam dan doa.", "Apersepsi: " + fact}, "support": []string{"Membaca materi bersama guru."}, "regular": []string{"Berdiskusi dalam kelompok."},
		"enrichment": []string{"Mencari contoh lain di sekitar sekolah."}, "closing": []string{"Menyimpulkan pelajaran."},
		"formative": "Tanya jawab lisan.", "summative": "Tes tertulis singkat.", "rubric": "Tepat, lengkap, dan jelas.", "reflection": "Bagian mana yang paling sulit?", "notes": "Siapkan alat tulis.",
	}
}
