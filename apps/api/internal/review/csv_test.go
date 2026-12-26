package review

import "testing"

func TestCellsNeverStartAFormula(t *testing.T) {
	for in, want := range map[string]string{
		"Bu Sari":         "Bu Sari",
		"=1+1":            "'=1+1",
		"  @cmd":          "'  @cmd",
		"Rani, S.Pd":      `"Rani, S.Pd"`,
		"a,=1+1":          `"a,'=1+1"`,
		"a;  -2":          `"a;  '-2"`,
		`a,"=HYPERLINK()`: `"a,""'=HYPERLINK()"`,
		"a\n+b":           "\"a\n'+b\"",
		"Bab 1-2":         "Bab 1-2",
	} {
		if got := csvCell(in); got != want {
			t.Errorf("%q: %q, want %q", in, got, want)
		}
	}
}
