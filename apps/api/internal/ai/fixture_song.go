package ai

import (
	"bytes"
	"context"
	"fmt"
	"strings"
	"sync"
)

// fixtureMusician records half a minute of silence, and spreads the words evenly over it.
type fixtureMusician struct {
	mu     sync.Mutex
	lyrics map[string]string
}

const fixtureSeconds = 30

func (m *fixtureMusician) Order(_ context.Context, _, lyrics string) (string, Usage, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	task := fmt.Sprintf("fixture-%d", len(m.lyrics)+1)
	if m.lyrics == nil {
		m.lyrics = map[string]string{}
	}
	m.lyrics[task] = lyrics
	return task, Usage{Provider: "fixture", Model: "fixture"}, nil
}

func (m *fixtureMusician) Tracks(_ context.Context, _ string) ([]Track, Usage, error) {
	return []Track{{ID: "satu", URL: "1"}, {ID: "dua", URL: "2"}}, Usage{Provider: "fixture", Model: "fixture"}, nil
}

func (m *fixtureMusician) Align(_ context.Context, task, _ string) ([]Word, Usage, error) {
	m.mu.Lock()
	lyrics := m.lyrics[task]
	m.mu.Unlock()
	var words []Word
	for _, w := range strings.Fields(lyrics) {
		if !strings.HasPrefix(w, "[") {
			words = append(words, Word{Text: w})
		}
	}
	step := float64(fixtureSeconds-1) / float64(max(len(words), 1))
	for i := range words {
		words[i].Start, words[i].End = float64(i)*step+0.5, float64(i+1)*step+0.5
	}
	return words, Usage{Provider: "fixture", Model: "fixture"}, nil
}

// Download returns silent frames of 24 ms each: MPEG-1 Layer III, 32 kbit/s, 48 kHz, one channel.
func (m *fixtureMusician) Download(context.Context, string) ([]byte, error) {
	frame := append([]byte{0xff, 0xfb, 0x14, 0xc0}, make([]byte, 92)...)
	return bytes.Repeat(frame, fixtureSeconds*1000/24), nil
}
