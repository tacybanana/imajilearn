package xlsx

import (
	"bytes"
	"strings"
	"testing"

	"github.com/xuri/excelize/v2"
)

func TestNamesAreValidAndUnique(t *testing.T) {
	long := strings.Repeat("a", 40)
	got := Names([]string{"IPA/IPS", "ipa ips", "Rekap", "'", long, long}, "Rekap")
	want := []string{"IPA IPS", "ipa ips (2)", "Rekap (2)", "Mapel", long[:31], long[:27] + " (2)"}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("name %d = %q, want %q", i, got[i], want[i])
		}
	}
}

func TestTextNeverBecomesAFormula(t *testing.T) {
	raw, err := Write([]Sheet{{Name: "Uji", Rows: [][]any{{"Nama", "Nilai"}, {"=1+1", 87.5}}}})
	if err != nil {
		t.Fatal(err)
	}
	f, err := excelize.OpenReader(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	formula, _ := f.GetCellFormula("Uji", "A2")
	value, _ := f.GetCellValue("Uji", "A2")
	if formula != "" || value != "=1+1" {
		t.Errorf("formula %q, value %q", formula, value)
	}
}
