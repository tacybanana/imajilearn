package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"hash/fnv"
	"image"
	"image/color"
	"image/png"
	"regexp"
	"strings"
)

// Fixture answers without any service. Development and tests use it, so nobody pays for trying a button.
func Fixture() *Kit {
	return &Kit{Writer: fixtureWriter{}, Painters: []Painter{fixturePainter{}}}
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
