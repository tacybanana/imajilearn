package classroom

import (
	"fmt"
	"slices"
	"strings"

	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/xlsx"
)

const (
	recapSheet  = "Rekap Nilai"
	eraporSheet = "Siap e-Rapor"
)

var (
	kindShort = map[string]string{Formative: "Formatif", Task: "Tugas/LKPD", Unit: "Sumatif LM", Midterm: "PTS", Final: "PAS"}
	statusFor = map[string]string{NoScore: "Belum ada nilai", Remedial: "Perlu remedial", Passed: "Tuntas", Enrichment: "Pengayaan"}
)

// optional leaves a cell empty instead of printing a zero for a missing number.
func optional[T any](v *T) any {
	if v == nil {
		return nil
	}
	return *v
}

func remark(g StudentGrade) string {
	var parts []string
	if g.provisional() {
		missing := make([]string, len(g.MissingKinds))
		for i, kind := range g.MissingKinds {
			missing[i] = kindShort[kind]
		}
		parts = append(parts, "Sementara: "+strings.Join(missing, ", ")+" belum diisi")
	}
	if g.Reason == reasonZeroWeight {
		parts = append(parts, "Belum ada nilai pada jenis yang dihitung")
	}
	return strings.Join(parts, "; ")
}

func leftRemark(st Student) []string {
	if st.LeftOn == nil {
		return nil
	}
	return []string{"Keluar " + *st.LeftOn}
}

func joined(parts ...string) string {
	return strings.Join(slices.DeleteFunc(parts, func(s string) bool { return s == "" }), "; ")
}

func identity(st Student) []any {
	nisn := ""
	if st.NISN != nil {
		nisn = *st.NISN
	}
	return []any{st.RollNumber, nisn, st.Name}
}

func subjectSheet(name string, b *Gradebook) xlsx.Sheet {
	head := []any{"No", "NISN", "Nama"}
	for _, a := range b.Assessments {
		label := fmt.Sprintf("%s (%s, maks %d)", a.Title, kindShort[a.Kind], a.MaxScore)
		head = append(head, label+" – Skor")
		if remediable(a.Kind) {
			head = append(head, label+" – Remedial")
		}
		head = append(head, label+" – Nilai")
	}
	for _, kind := range kinds {
		head = append(head, "Rata-rata "+kindShort[kind]+" (sebelum pembulatan)")
	}
	rows := [][]any{append(head, "Nilai Akhir", "Status", "Keterangan")}
	for i, st := range b.Students {
		g, row := b.Grades[i], identity(st)
		for _, a := range b.Assessments {
			c := g.Cells[a.ID]
			score := optional(c.Score)
			if c.Excused {
				score = "Berhalangan"
			}
			row = append(row, score)
			if remediable(a.Kind) {
				row = append(row, optional(c.Remedial))
			}
			row = append(row, optional(c.Rounded))
		}
		for _, k := range g.Kinds {
			row = append(row, optional(k.Average))
		}
		rows = append(rows, append(row, optional(g.Rounded), statusFor[g.Status], joined(append([]string{remark(g)}, leftRemark(st)...)...)))
	}
	widths := []float64{5, 12, 28}
	for range len(rows[0]) - 3 {
		widths = append(widths, 14)
	}
	return xlsx.Sheet{Name: name, Rows: rows, Widths: widths}
}

func gradeWorkbook(c ClassroomDetail, books []*Gradebook, semester int, single bool, summary AttendanceSummary) (*httpx.File, error) {
	recapHead, eraporHead := []any{"No", "NISN", "Nama"}, []any{"No", "NISN", "Nama"}
	recapWidths, eraporWidths := []float64{5, 12, 28}, []float64{5, 12, 28}
	labels := make([]string, len(books))
	for i, b := range books {
		labels[i] = b.Subject.Name
		recapHead = append(recapHead, b.Subject.Name, b.Subject.Name+" – Status")
		eraporHead = append(eraporHead, b.Subject.Name+" – Nilai", b.Subject.Name+" – Deskripsi")
		recapWidths = append(recapWidths, 16, 16)
		eraporWidths = append(eraporWidths, 10, 48)
	}
	recap := [][]any{recapHead}
	erapor := [][]any{append(eraporHead, "Sakit", "Izin", "Alpa", "Keterangan")}
	for i, st := range c.Students {
		short, long := identity(st), identity(st)
		var remarks []string
		for _, b := range books {
			g := b.Grades[i]
			short = append(short, optional(g.Rounded), statusFor[g.Status])
			long = append(long, optional(g.Rounded), g.Description)
			if text := remark(g); text != "" {
				remarks = append(remarks, b.Subject.Name+": "+text)
			}
		}
		// A dash separates "never recorded" from "never absent".
		sick, permit, absent := any("–"), any("–"), any("–")
		if a := summary.Students[i]; a.Days > 0 {
			sick, permit, absent = a.S, a.I, a.A
		}
		recap = append(recap, short)
		erapor = append(erapor, append(long, sick, permit, absent, joined(append(remarks, leftRemark(st)...)...)))
	}
	sheets := []xlsx.Sheet{{Name: recapSheet, Rows: recap, Widths: recapWidths}, {Name: eraporSheet, Rows: erapor, Widths: append(eraporWidths, 7, 7, 7, 40)}}
	for i, name := range xlsx.Names(labels, recapSheet, eraporSheet) {
		sheets = append(sheets, subjectSheet(name, books[i]))
	}
	body, err := xlsx.Write(sheets)
	if err != nil {
		return nil, err
	}
	name := "Nilai_" + c.Name
	if single {
		name += "_" + books[0].Subject.Name
	}
	return httpx.Attachment(fmt.Sprintf("%s_S%d_%d.xlsx", name, semester, c.AcademicYear), xlsx.Type, body), nil
}
