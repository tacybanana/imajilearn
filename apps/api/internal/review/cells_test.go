package review

import "testing"

func TestGradeOf(t *testing.T) {
	t.Parallel()
	for name, want := range map[string]int{"5A": 5, "Kelas 5": 5, "kelas VB": 5, "IV": 4, "VI-A": 6, "III Mawar": 3, "6": 6, "Melati": 0, "10A": 0, "": 0, "Ilalang": 0} {
		if got := gradeOf(name); got != want {
			t.Errorf("%q: %d, want %d", name, got, want)
		}
	}
}

func TestCSVCells(t *testing.T) {
	t.Parallel()
	for want, v := range map[string]any{"1,5": 1.5, "": nil, "'=1+1": "=1+1", "' -x": " -x", `"a;b"`: "a;b", `"a""b"`: `a"b`, "5A": "5A"} {
		if got := csvCell(v); got != want {
			t.Errorf("%v: %q, want %q", v, got, want)
		}
	}
}
