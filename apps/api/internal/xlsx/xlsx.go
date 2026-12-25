// Package xlsx writes simple workbooks. Text stays text, so a name that starts with "=" never becomes a formula.
package xlsx

import (
	"bytes"
	"fmt"
	"strings"

	"github.com/xuri/excelize/v2"
)

const Type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

type Sheet struct {
	Name string
	Rows [][]any
	// Widths may be shorter than a row. Missing columns get 20.
	Widths []float64
	// Plain sheets have no bold, frozen header row.
	Plain bool
}

// Write renders the sheets in order. Names must already be valid and unique.
func Write(sheets []Sheet) ([]byte, error) {
	f := excelize.NewFile()
	defer f.Close()
	bold, err := f.NewStyle(&excelize.Style{Font: &excelize.Font{Bold: true}})
	if err != nil {
		return nil, err
	}
	for i, sheet := range sheets {
		if i == 0 {
			err = f.SetSheetName("Sheet1", sheet.Name)
		} else {
			_, err = f.NewSheet(sheet.Name)
		}
		if err != nil {
			return nil, err
		}
		if err := write(f, sheet, bold); err != nil {
			return nil, err
		}
	}
	var out bytes.Buffer
	err = f.Write(&out)
	return out.Bytes(), err
}

func write(f *excelize.File, sheet Sheet, bold int) error {
	w, err := f.NewStreamWriter(sheet.Name)
	if err != nil {
		return err
	}
	for col := range len(sheet.Rows[0]) {
		width := 20.0
		if col < len(sheet.Widths) {
			width = sheet.Widths[col]
		}
		if err := w.SetColWidth(col+1, col+1, width); err != nil {
			return err
		}
	}
	if !sheet.Plain {
		if err := w.SetPanes(&excelize.Panes{Freeze: true, YSplit: 1, TopLeftCell: "A2", ActivePane: "bottomLeft"}); err != nil {
			return err
		}
	}
	for n, row := range sheet.Rows {
		opts := []excelize.RowOpts{}
		if n == 0 {
			opts = append(opts, excelize.RowOpts{StyleID: bold})
		}
		if err := w.SetRow(fmt.Sprintf("A%d", n+1), row, opts...); err != nil {
			return err
		}
	}
	return w.Flush()
}

const maxName = 31

// Names turns labels into sheet names that Excel accepts, unique without regard to case.
func Names(labels []string, reserved ...string) []string {
	used := map[string]bool{}
	for _, name := range reserved {
		used[strings.ToLower(name)] = true
	}
	names := make([]string, len(labels))
	for i, label := range labels {
		base := strings.Trim(strings.Map(func(r rune) rune {
			if strings.ContainsRune(`[]:*?/\`, r) || r < ' ' {
				return ' '
			}
			return r
		}, label), "' ")
		if base == "" {
			base = "Mapel"
		}
		name := cut(base, maxName)
		for n := 2; used[strings.ToLower(name)]; n++ {
			suffix := fmt.Sprintf(" (%d)", n)
			name = cut(base, maxName-len(suffix)) + suffix
		}
		used[strings.ToLower(name)] = true
		names[i] = name
	}
	return names
}

func cut(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return strings.TrimRight(string(r[:n]), "' ")
	}
	return s
}
