package studio

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
)

func lyricsOf(sections ...SongSection) json.RawMessage {
	raw, _ := json.Marshal(Song{Title: "Air", LearningPoints: []string{"Air menguap"}, Sections: sections})
	return raw
}

func TestSongRules(t *testing.T) {
	verse := SongSection{"verse", []string{"Air laut hangat oleh matahari", "Lalu naik perlahan ke langit"}}
	chorus := SongSection{"chorus", []string{"Air menguap ke udara", "Hei hei ayo bernyanyi"}}
	for name, c := range map[string]struct {
		sections []SongSection
		ok       bool
	}{
		"complete":         {[]SongSection{verse, chorus, verse}, true},
		"no chorus":        {[]SongSection{verse, verse, verse}, false},
		"too short":        {[]SongSection{chorus, verse}, false},
		"stage direction":  {[]SongSection{verse, chorus, {"verse", []string{"[tepuk tangan]", "Air naik"}}}, false},
		"answered":         {[]SongSection{verse, chorus, {"response", []string{"Ke mana air pergi?", "Ayo jawab bersama", "Naik ke langit"}}}, true},
		"question at end":  {[]SongSection{verse, chorus, {"response", []string{"Naik ke langit", "Ke mana air pergi?"}}}, false},
		"only invitations": {[]SongSection{verse, chorus, {"response", []string{"Naik ke langit", "Turun ke bumi"}}}, false},
	} {
		if _, problem := songOf(lyricsOf(c.sections...)); (problem == "") != c.ok {
			t.Errorf("%s: %q", name, problem)
		}
	}
}

func sing(text string) (words []ai.Word) {
	for i, w := range strings.Fields(text) {
		words = append(words, ai.Word{Text: w, Start: float64(i), End: float64(i) + 1})
	}
	return words
}

func TestCues(t *testing.T) {
	song := Song{Sections: []SongSection{{"verse", []string{"Air naik", "ke langit"}}, {"chorus", []string{"Hei, air!", "Turun lagi"}}}}
	want := []Cue{{0, 0, 2}, {1, 2, 4}, {2, 4, 6}, {3, 6, 8}}
	if got := song.cuesOf(sing("Air naik ke LANGIT Hei, air! turun lagi")); !reflect.DeepEqual(got, want) {
		t.Fatalf("%v", got)
	}
	// A label glued to a word is not sung, and a repeated chorus lights up its own lines again.
	got := song.cuesOf(sing("[Verse]Air naik ke langit Hei air turun lagi hei air turun lagi"))
	if len(got) != 6 || got[4].Line != 2 || got[5] != (Cue{3, 10, 12}) {
		t.Fatalf("%v", got)
	}
	for _, other := range []string{"", "Air naik", "Air turun ke langit Hei air turun lagi", "Air naik ke langit Hei air turun lagi oh yeah"} {
		if got := song.cuesOf(sing(other)); got != nil {
			t.Errorf("%q gave %v", other, got)
		}
	}
	back := sing("Air naik ke langit Hei air turun lagi")
	back[3].Start = 1
	if got := song.cuesOf(back); got != nil {
		t.Errorf("times that run backwards gave %v", got)
	}
}
