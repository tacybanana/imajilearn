package studio

import (
	"context"
	"encoding/json"
	"errors"
	"regexp"
	"strings"
	"sync"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
)

const (
	// chunkSize keeps a long chapter within what one answer can explain, in characters.
	chunkSize = 4500
	// smallest is where cutting a text in half stops helping an answer that is too long.
	smallest = 650
)

// scene is one page of a lesson as the illustrator sees it.
type scene struct {
	Title string
	Lines []string
	Hint  string
}

// lessonContent is a lesson whose pages each get at most one picture.
type lessonContent interface {
	scenes() []scene
	name() string
}

// part is a piece of the source text with the lesson made from it.
type part[T any] struct {
	Text   string `json:"text"`
	Result *T     `json:"result"`
}

// lesson writes the text in parts, joins them, and then draws a picture for each page.
func lesson[T lessonContent](ctx context.Context, j *mediaJob, rules string, check func(json.RawMessage) (T, string), join func(title string, parts []T) T) error {
	var content T
	if j.content == nil {
		var err error
		if content, err = lessonText(ctx, j, rules, check, join); err != nil {
			return err
		}
	} else if err := json.Unmarshal(j.content, &content); err != nil {
		return err
	}
	if err := illustrate(ctx, j, content.scenes()); err != nil {
		return err
	}
	return j.put(ctx, `status = 'ready', done = total, generated_at = coalesce(generated_at, now()), updated_at = now(), work = null`)
}

func lessonText[T lessonContent](ctx context.Context, j *mediaJob, rules string, check func(json.RawMessage) (T, string), join func(string, []T) T) (content T, err error) {
	var parts []part[T]
	if j.work != nil {
		if err := json.Unmarshal(j.work, &parts); err != nil {
			return content, err
		}
	} else {
		for _, text := range chunks(j.text, chunkSize) {
			parts = append(parts, part[T]{Text: text})
		}
	}
	for {
		var open []int
		for i := range parts {
			if parts[i].Result == nil && len(open) < 2 {
				open = append(open, i)
			}
		}
		if len(open) == 0 {
			break
		}
		many := len(parts) > 1
		results, errs := make([]T, len(open)), make([]error, len(open))
		var group sync.WaitGroup
		for n, i := range open {
			group.Go(func() {
				r := ai.Request{Feature: j.kind, System: rules, Data: map[string]string{"title": j.title, "text": parts[i].Text}}
				if many {
					r.System += "\nIni potongan berurutan dari materi yang lebih panjang. Jelaskan konsep di potongan ini saja. Lewati pengantar dan penutup umum."
				}
				results[n], errs[n] = ask(ctx, j.job, r, check)
			})
		}
		group.Wait()
		// From the back, so that cutting a part in two does not move the ones still to be handled.
		for n := len(open) - 1; n >= 0; n-- {
			i := open[n]
			switch {
			case errs[n] == nil:
				parts[i].Result = &results[n]
			case ai.CodeOf(errs[n]) == ai.TooLong && len([]rune(parts[i].Text)) > smallest:
				var halves []part[T]
				for _, text := range chunks(parts[i].Text, len([]rune(parts[i].Text))/2+1) {
					halves = append(halves, part[T]{Text: text})
				}
				parts = append(parts[:i], append(halves, parts[i+1:]...)...)
				errs[n] = nil
			}
		}
		done := 0
		for _, p := range parts {
			if p.Result != nil {
				done++
			}
		}
		work, err := json.Marshal(parts)
		if err != nil {
			return content, err
		}
		if err := j.put(ctx, `work = $3, done = $4, total = $5`, work, done, len(parts)); err != nil {
			return content, err
		}
		if err := errors.Join(errs...); err != nil {
			return content, err
		}
	}
	finished := make([]T, len(parts))
	for i, p := range parts {
		finished[i] = *p.Result
	}
	content = finished[0]
	if len(finished) > 1 {
		content = join(j.title, finished)
	}
	body, err := json.Marshal(content)
	if err != nil {
		return content, err
	}
	return content, j.put(ctx, `content = $3, title = $4, work = null, done = 0, total = $5`, body, oneLine(content.name(), 120), len(content.scenes()))
}

var sentenceBreak = regexp.MustCompile(`[.!?]\s+`)

// chunks cuts text at the end of a paragraph, a sentence or a word, whichever comes first near the target size.
func chunks(text string, size int) (out []string) {
	rest := []rune(strings.TrimSpace(text))
	for len(rest) > size {
		start := size * 65 / 100
		window := string(rest[start:size])
		cut := size
		if i := strings.LastIndex(window, "\n"); i >= 0 {
			cut = start + len([]rune(window[:i+1]))
		} else if ends := sentenceBreak.FindAllStringIndex(window, -1); len(ends) > 0 {
			cut = start + len([]rune(window[:ends[len(ends)-1][1]]))
		} else if i := strings.LastIndex(window, " "); i >= 0 {
			cut = start + len([]rune(window[:i+1]))
		}
		out = append(out, strings.TrimSpace(string(rest[:cut])))
		rest = []rune(strings.TrimSpace(string(rest[cut:])))
	}
	return append(out, string(rest))
}
