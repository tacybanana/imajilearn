package studio

import (
	"fmt"
	"reflect"
	"strings"
	"testing"
)

func entriesOf(answers ...string) (out []CrosswordEntry) {
	for i, a := range answers {
		out = append(out, CrosswordEntry{ID: fmt.Sprint(i), Answer: a})
	}
	return out
}

// checkGrid reads the grid like a child would: every run of two or more letters has to be a word of the puzzle.
func checkGrid(t *testing.T, g CrosswordGrid) {
	t.Helper()
	if g.Width > gridSize || g.Height > gridSize {
		t.Fatalf("%d x %d", g.Width, g.Height)
	}
	cells := make([][]byte, g.Height)
	for r := range cells {
		cells[r] = []byte(strings.Repeat(" ", g.Width))
	}
	across, down := map[string]bool{}, map[string]bool{}
	for _, w := range g.Words {
		for k := range len(w.Letters) {
			r, c := w.Row, w.Col+k
			if w.Down {
				r, c = w.Row+k, w.Col
			}
			if old := cells[r][c]; old != ' ' && old != w.Letters[k] {
				t.Fatalf("%s: %c on top of %c", w.Letters, w.Letters[k], old)
			}
			cells[r][c] = w.Letters[k]
		}
		if w.Down {
			down[w.Letters] = true
		} else {
			across[w.Letters] = true
		}
	}
	for r := range g.Height {
		for run := range strings.FieldsSeq(string(cells[r])) {
			if len(run) > 1 && !across[run] {
				t.Fatalf("%q reads across\n%s", run, cells)
			}
		}
	}
	for c := range g.Width {
		var column strings.Builder
		for r := range g.Height {
			column.WriteByte(cells[r][c])
		}
		for run := range strings.FieldsSeq(column.String()) {
			if len(run) > 1 && !down[run] {
				t.Fatalf("%q reads down\n%s", run, cells)
			}
		}
	}
}

func TestCrossword(t *testing.T) {
	entries := entriesOf("Paru-paru", "Hidung", "Trakea", "Bronkus", "Alveolus", "Oksigen", "Diafragma", "Udara", "Napas", "Laring", "Faring", "Darah")
	g := layCrossword(entries, len(entries), shortestWord, longestWord)
	checkGrid(t, g)
	if len(g.Words) < 11 {
		t.Fatalf("only %d words found a place: %v", len(g.Words), g.Leftovers)
	}
	if again := layCrossword(entries, len(entries), shortestWord, longestWord); !reflect.DeepEqual(g, again) {
		t.Fatal("the same words gave another puzzle")
	}
	if few := layCrossword(entries, 5, shortestWord, longestWord); len(few.Words) != 5 || few.Leftovers[0].Reason != "limit" {
		t.Fatalf("%+v", few)
	}
}

func TestCrosswordLeavesWordsOut(t *testing.T) {
	g := layCrossword(entriesOf("Oksigen", "oksigen", "CO2", "di", "Zzz", "Résumé", "Pertanggungjawaban"), 30, shortestWord, longestWord)
	checkGrid(t, g)
	got := map[string]string{}
	for _, l := range g.Leftovers {
		got[l.ID] = l.Reason
	}
	want := map[string]string{"1": "duplicate", "2": "invalid", "3": "invalid", "4": "noFit", "6": "invalid"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("%v", got)
	}
	if none := layCrossword(nil, 30, shortestWord, longestWord); none.Width != 0 || len(none.Words) != 0 {
		t.Fatalf("%+v", none)
	}
}
