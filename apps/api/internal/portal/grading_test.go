package portal

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/studio"
)

func TestPlainAnswers(t *testing.T) {
	for given, want := range map[string]string{
		"  Paru - PARU! ": "paru - paru", "“3,5 Meter”": "3.5 meter", "ﬁsika": "fisika", "...": "", "(a), b": "a), b",
	} {
		if got := plain(given); got != want {
			t.Errorf("plain(%q) = %q, want %q", given, got, want)
		}
	}
}

func TestScaleRoundsHalfUp(t *testing.T) {
	for _, c := range []struct {
		score, most float64
		column      int
		want        int64
	}{{7, 9, 100, 7778}, {1, 3, 100, 3333}, {0.5, 1, 1, 50}, {9, 9, 1000, 100000}, {0, 9, 100, 0}, {1, 16, 1, 6}, {1, 8, 1, 13}} {
		if got := scale(c.score, c.most, c.column); got != c.want {
			t.Errorf("scale(%v, %v, %d) = %d, want %d", c.score, c.most, c.column, got, c.want)
		}
	}
}

func TestOrderIsStablePerAttempt(t *testing.T) {
	questions := make([]studio.ExamQuestion, 20)
	for i := range questions {
		questions[i] = studio.ExamQuestion{ID: string(rune('a' + i)), Form: multipleChoice, Options: []string{"1", "2", "3", "4"}}
	}
	order := func(seed string) string {
		raw, _ := json.Marshal(forStudent(questions, seed))
		return string(raw)
	}
	if order("x:1") != order("x:1") || order("x:1") == order("x:2") {
		t.Fatal("the order has to depend on the attempt, and on nothing else")
	}
	for i, item := range review(questions, AnswerMarks{}, "x:1") {
		if asked := forStudent(questions, "x:1")[i]; asked.ID != item.ID || asked.Number != item.Number {
			t.Fatalf("question %d was %s, and the review calls it %s", item.Number, asked.ID, item.ID)
		}
	}
}

func TestOverriddenOnlyWhenAnAutomaticScoreChanges(t *testing.T) {
	five, zero := 5.0, 0.0
	questions := []studio.ExamQuestion{{ID: "a", Score: 5}, {ID: "b", Score: 5}, {ID: "c", Score: 5}}
	got, err := override(questions, AnswerMarks{"a": {Score: &five, Auto: true}, "b": {Score: &five, Auto: true}, "c": {}}, map[string]MarkInput{"a": {Score: &five}, "b": {Score: &zero}, "c": {Score: &five}})
	if err != nil || got["a"].Overridden || !got["b"].Overridden || got["c"].Overridden {
		t.Fatalf("got %+v, %v", got, err)
	}
	if _, err := override(questions, AnswerMarks{}, map[string]MarkInput{"a": {}}); err == nil {
		t.Fatal("a missing question was accepted")
	}
}

func TestWorksheetsKeepAnswersFromStudents(t *testing.T) {
	const hidden = "KUNCI"
	for _, w := range []studio.Worksheet{
		{Type: "crossword", Notes: hidden, Crossword: &studio.Crossword{Entries: []studio.CrosswordEntry{{ID: "1", Answer: hidden, Clue: "petunjuk", Evidence: hidden}},
			Grid: studio.CrosswordGrid{Words: []studio.CrosswordWord{{ID: "1", Letters: hidden, Number: 1}}}}},
		{Type: "foldable", Notes: hidden, Foldable: &studio.Foldable{Panels: []studio.FoldablePanel{{FrontTitle: "petunjuk", InsideText: hidden, Answer: hidden}}, Questions: []string{hidden}, Rubric: []string{hidden}}},
		{Type: "labeling", Notes: hidden, Labeling: &studio.Labeling{Title: "petunjuk", Labels: []studio.PictureLabel{{Clue: "petunjuk", Answer: hidden}}}},
		{Type: "observation", Notes: hidden, Observation: &studio.Observation{Objective: "petunjuk", Examples: [][]string{{hidden}}, Questions: []studio.ObservationQuestion{{Prompt: "petunjuk", Answer: hidden}}}},
	} {
		raw, _ := json.Marshal(worksheetFor(w, "x"))
		if strings.Contains(string(raw), hidden) || !strings.Contains(string(raw), "petunjuk") {
			t.Errorf("%s: %s", w.Type, raw)
		}
		if w.WordBank = true; w.Type == "crossword" || w.Type == "labeling" {
			if got := worksheetFor(w, "x").WordBank; len(got) != 1 || got[0] != hidden {
				t.Errorf("%s has word bank %v", w.Type, got)
			}
		}
	}
}
