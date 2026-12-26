package review

import (
	"context"
	"errors"
	"fmt"
	"math"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
	"github.com/tacybanana/imajilearn/apps/api/internal/xlsx"
)

var (
	errReport       = httpx.Fail(http.StatusNotFound, "REPORT_NOT_FOUND", "Laporan tidak ditemukan.")
	errReportLocked = httpx.Fail(http.StatusConflict, "REPORT_LOCKED", "Laporan sudah dikunci dan tidak dapat diubah.")
	errReportOpen   = httpx.Fail(http.StatusConflict, "REPORT_NOT_LOCKED", "Kunci laporan sebelum mengunduhnya.")
)

func round(v float64, digits int) float64 {
	p := math.Pow10(digits)
	return math.Round(v*p) / p
}

type ReportSchool struct {
	Name     string `json:"name"`
	NPSN     string `json:"npsn"`
	District string `json:"district"`
}

type ReportWork struct {
	Title   string    `json:"title"`
	Kind    string    `json:"kind" enum:"MATERIAL,LKPD,EXAM"`
	Teacher string    `json:"teacher"`
	Subject string    `json:"subject"`
	Grade   int       `json:"grade"`
	At      time.Time `json:"at"`
}

// ReportNote leaves out what was written, because findings can name a student.
type ReportNote struct {
	Teacher        string     `json:"teacher"`
	Focus          string     `json:"focus" enum:"PLANNING,DELIVERY,ASSESSMENT"`
	FollowUp       bool       `json:"followUp"`
	SharedAt       time.Time  `json:"sharedAt"`
	AcknowledgedAt *time.Time `json:"acknowledgedAt"`
}

type ReportFigures struct {
	School      ReportSchool `json:"school"`
	Overview    Overview     `json:"overview"`
	Methodology []string     `json:"methodology"`
	Submissions []ReportWork `json:"submissions"`
	Notes       []ReportNote `json:"notes"`
}

type Report struct {
	ID           string     `json:"id" format:"uuid"`
	AcademicYear int        `json:"academicYear"`
	Semester     int        `json:"semester" enum:"1,2"`
	Title        string     `json:"title"`
	Note         string     `json:"note" doc:"Catatan metodologi sekolah"`
	CreatedBy    string     `json:"createdBy"`
	CreatedAt    time.Time  `json:"createdAt"`
	LockedBy     string     `json:"lockedBy"`
	LockedAt     *time.Time `json:"lockedAt" doc:"Null selama masih draf"`
	Version      int        `json:"version"`
}

type ReportDetail struct {
	Report
	Figures ReportFigures `json:"figures" doc:"Dihitung langsung selama draf, tetap setelah dikunci"`
}

const reportSQL = `select r.id, r.academic_year, r.semester, r.title, r.note, c.name, r.created_at, coalesce(l.name, ''), r.locked_at, r.version
	from school_reports r join memberships cm on cm.id = r.created_by join accounts c on c.id = cm.account_id
	left join memberships lm on lm.id = r.locked_by left join accounts l on l.id = lm.account_id where r.school_id = $1 `

// lockedOnly is what an admin still reads after the plan ended.
func lockedOnly(m schools.Member) string {
	if m.Phase == billing.Active {
		return ``
	}
	return `and r.locked_at is not null `
}

func oneReport(ctx context.Context, q db.Q, m schools.Member, id string) (Report, error) {
	rows, err := q.Query(ctx, reportSQL+lockedOnly(m)+`and r.id = $2`, m.SchoolID, id)
	if err != nil {
		return Report{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Report])
	if errors.Is(err, pgx.ErrNoRows) {
		err = errReport
	}
	return v, err
}

func reportFigures(ctx context.Context, q db.Q, m schools.Member, r Report) (f ReportFigures, err error) {
	if r.LockedAt != nil {
		err = q.QueryRow(ctx, `select figures from school_reports where id = $1`, r.ID).Scan(&f)
		return f, err
	}
	// Operators read the same report as admins, so the setting of the school decides for both.
	open, err := seesTeachers(ctx, q, m.SchoolID)
	if err != nil {
		return f, err
	}
	nobody := m
	nobody.ID = "00000000-0000-0000-0000-000000000000"
	if f.Overview, err = overview(ctx, q, nobody, Term{r.AcademicYear, r.Semester}, open); err != nil {
		return f, err
	}
	for _, list := range []*Figures{&f.Overview.Grades, &f.Overview.Presence} {
		shown := []ClassGroup{}
		for _, g := range list.Groups {
			if !g.hidden() {
				shown = append(shown, g)
			}
		}
		list.Groups = shown
	}
	f.Methodology = []string{
		"Perangkat dihitung dari salinan yang diajukan guru ke sekolah untuk semester ini. Perangkat yang tidak diajukan tidak terlihat dan tidak dihitung.",
		"Nilai dan kehadiran berasal dari Kelas Resmi. Rata-rata nilai memakai catatan penilaian dan tidak menghitung ketuntasan KKTP.",
		fmt.Sprintf("Kelompok dengan kurang dari %d siswa tidak dirinci dan tidak masuk total.", fewStudents),
		"Pengajuan yang ditarik dan draf catatan supervisi tidak dihitung.",
		"Data perangkat dan jadwal tidak membuktikan pembelajaran sudah terlaksana.",
	}
	if err = q.QueryRow(ctx, `select name, case when npsn_verified_at is not null then npsn else '' end, district from schools where id = $1`, m.SchoolID).Scan(&f.School.Name, &f.School.NPSN, &f.School.District); err != nil {
		return f, err
	}
	rows, err := q.Query(ctx, `select f.title, f.kind, a.name, f.subject, f.grade, f.created_at from submissions x join frozen_copies f on f.id = x.id
		join memberships m on m.id = f.owner_id join accounts a on a.id = m.account_id
		where x.school_id = $1 and x.withdrawn_at is null and x.academic_year = $2 and x.semester = $3 order by f.created_at, f.id`, m.SchoolID, r.AcademicYear, r.Semester)
	if err != nil {
		return f, err
	}
	if f.Submissions, err = pgx.CollectRows(rows, pgx.RowToStructByPos[ReportWork]); err != nil {
		return f, err
	}
	rows, err = q.Query(ctx, `select a.name, n.focus, n.follow_up <> '', n.shared_at, n.acknowledged_at from supervision_notes n join memberships m on m.id = n.teacher_id join accounts a on a.id = m.account_id
		where n.school_id = $1 and n.shared_at is not null and n.academic_year = $2 and n.semester = $3 order by n.shared_at, n.id`, m.SchoolID, r.AcademicYear, r.Semester)
	if err != nil {
		return f, err
	}
	f.Notes, err = pgx.CollectRows(rows, pgx.RowToStructByPos[ReportNote])
	return f, err
}

func (f ReportFigures) acknowledged() (n int) {
	for _, note := range f.Notes {
		if note.AcknowledgedAt != nil {
			n++
		}
	}
	return n
}

var (
	workNames  = map[string]string{"MATERIAL": "Materi", "LKPD": "LKPD", "EXAM": "Naskah ujian"}
	focusNames = map[string]string{"PLANNING": "Perencanaan", "DELIVERY": "Pelaksanaan", "ASSESSMENT": "Asesmen"}
	roleNames  = map[string]string{schools.Admin: "Admin", schools.Operator: "Operator", schools.Teacher: "Guru"}
)

// orNothing turns a missing figure into an empty cell.
func orNothing[T any](v *T) any {
	if v == nil {
		return nil
	}
	return *v
}

func gradeCell(grade int) any {
	if grade == 0 {
		return nil
	}
	return grade
}

// tables are the rows behind both downloads, with the header first.
func (r ReportDetail) tables(m schools.Member) map[string][][]any {
	day := func(t *time.Time) any {
		if t == nil {
			return nil
		}
		zone, err := time.LoadLocation(m.Timezone)
		if err != nil {
			zone = time.FixedZone("WIB", 7*3600)
		}
		return t.In(zone).Format(time.DateOnly)
	}
	f, o := r.Figures, r.Figures.Overview
	summary := [][]any{
		{"Keterangan", "Nilai"},
		{"Judul", r.Title}, {"Sekolah", f.School.Name}, {"NPSN", f.School.NPSN}, {"Kabupaten/kota", f.School.District},
		{"Tahun ajaran", fmt.Sprintf("%d/%d", r.AcademicYear, r.AcademicYear+1)}, {"Semester", r.Semester},
		{"Disusun oleh", r.CreatedBy}, {"Dikunci oleh", r.LockedBy}, {"Tanggal dikunci", day(r.LockedAt)},
		{"Anggota aktif", o.Members}, {"Materi diajukan", o.Readiness.Materials}, {"Media diajukan", o.Readiness.Media}, {"LKPD diajukan", o.Readiness.Worksheets},
		{"Naskah ujian diajukan", o.Readiness.Exams}, {"Kisi-kisi lengkap", o.Readiness.Blueprints},
		{"Rata-rata nilai", orNothing(o.Grades.Value)}, {"Kelompok nilai yang disembunyikan", o.Grades.Hidden},
		{"Kehadiran (%)", orNothing(o.Presence.Value)}, {"Kelas kehadiran yang disembunyikan", o.Presence.Hidden},
		{"Perangkat diajukan", len(f.Submissions)}, {"Catatan supervisi", len(f.Notes)}, {"Catatan supervisi sudah dibaca", f.acknowledged()},
	}
	for i, line := range f.Methodology {
		summary = append(summary, []any{fmt.Sprintf("Metodologi %d", i+1), line})
	}
	summary = append(summary, []any{"Catatan metodologi sekolah", r.Note})

	cells := func(x Readiness) []any { return []any{x.Materials, x.Media, x.Worksheets, x.Exams, x.Blueprints} }
	teachers := [][]any{{"Guru", "Peran", "Materi", "Media", "LKPD", "Naskah ujian", "Kisi-kisi lengkap"}}
	for _, t := range o.Teachers {
		teachers = append(teachers, append([]any{t.Name, roleNames[t.Role]}, cells(t.Readiness)...))
	}
	teachers = append(teachers, append([]any{"Seluruh sekolah", nil}, cells(o.Readiness)...))

	classes := [][]any{{"Data", "Guru kelas", "Kelas", "Jenjang", "Penilaian", "Tanggal", "Jumlah siswa", "Rata-rata", "Hari tercatat", "Kehadiran (%)"}}
	for _, g := range o.Grades.Groups {
		classes = append(classes, []any{"Nilai", g.Teacher, g.Class, gradeCell(g.Grade), g.Title, g.Day, orNothing(g.Students), orNothing(g.Value), nil, nil})
	}
	for _, g := range o.Presence.Groups {
		classes = append(classes, []any{"Kehadiran", g.Teacher, g.Class, gradeCell(g.Grade), nil, nil, orNothing(g.Students), nil, orNothing(g.Days), orNothing(g.Value)})
	}

	submissions := [][]any{{"Judul", "Jenis", "Guru", "Mapel", "Jenjang", "Tanggal diajukan"}}
	for _, x := range f.Submissions {
		submissions = append(submissions, []any{x.Title, workNames[x.Kind], x.Teacher, x.Subject, gradeCell(x.Grade), day(&x.At)})
	}
	notes := [][]any{{"Guru", "Fokus", "Tindak lanjut", "Tanggal dibagikan", "Tanggal dibaca"}}
	for _, n := range f.Notes {
		followUp := "Tidak ada"
		if n.FollowUp {
			followUp = "Ada"
		}
		notes = append(notes, []any{n.Teacher, focusNames[n.Focus], followUp, day(&n.SharedAt), day(n.AcknowledgedAt)})
	}
	return map[string][][]any{"summary": summary, "teachers": teachers, "classes": classes, "submissions": submissions, "notes": notes}
}

func workbook(tables map[string][][]any) ([]byte, error) {
	return xlsx.Write([]xlsx.Sheet{
		{Name: "Ringkasan & Metodologi", Rows: tables["summary"], Widths: []float64{44, 80}},
		{Name: "Perangkat per Guru", Rows: tables["teachers"], Widths: []float64{28, 12}},
		{Name: "Agregat Kelas", Rows: tables["classes"], Widths: []float64{14, 28, 16, 10, 24}},
		{Name: "Supervisi", Rows: tables["notes"], Widths: []float64{28}},
		{Name: "Pengajuan", Rows: tables["submissions"], Widths: []float64{36, 16, 28}},
	})
}

// csvCell writes numbers with the decimal comma of Indonesian Excel. Text that could start a formula gets a quote in front.
var innerFormula = regexp.MustCompile(`([,;\t\r\n]\s*"?)([=+\-@])`)

func csvCell(v any) string {
	switch x := v.(type) {
	case nil:
		return ""
	case int:
		return strconv.Itoa(x)
	case float64:
		return strings.Replace(strconv.FormatFloat(x, 'f', -1, 64), ".", ",", 1)
	}
	// A program that splits at another character starts new cells inside this one, so those must not begin a formula either.
	text := innerFormula.ReplaceAllString(fmt.Sprint(v), "$1'$2")
	if strings.TrimLeft(text, " \t\r\n") != "" && strings.ContainsRune("=+-@", rune(strings.TrimLeft(text, " \t\r\n")[0])) || strings.HasPrefix(text, "\t") || strings.HasPrefix(text, "\r") {
		text = "'" + text
	}
	if strings.ContainsAny(text, "\",;\r\n") {
		text = `"` + strings.ReplaceAll(text, `"`, `""`) + `"`
	}
	return text
}

func csv(rows [][]any) []byte {
	var out strings.Builder
	out.WriteString("\ufeff")
	for _, row := range rows {
		cells := make([]string, len(row))
		for i, v := range row {
			cells[i] = csvCell(v)
		}
		out.WriteString(strings.Join(cells, ";") + "\r\n")
	}
	return []byte(out.String())
}

type reportList struct {
	Items []Report `json:"items"`
}

type ReportText struct {
	Title string `json:"title" minLength:"1" maxLength:"200"`
	Note  string `json:"note" maxLength:"4000"`
}

// ReportEdit has a name because two operations take it: Huma mixes up inline bodies that are shared.
type ReportEdit struct {
	ReportText
	Version int `json:"version"`
}

func (t *ReportText) clean() error {
	t.Title, t.Note = strings.Join(strings.Fields(t.Title), " "), strings.TrimSpace(t.Note)
	if t.Title == "" {
		return httpx.FailField("title", "Isi judul laporan.")
	}
	return nil
}

func (s *Service) registerReports() {
	detail := func(ctx context.Context, q db.Q, m schools.Member, id string) (v ReportDetail, err error) {
		if v.Report, err = oneReport(ctx, q, m, id); err != nil {
			return v, err
		}
		if v.Figures, err = reportFigures(ctx, q, m, v.Report); err != nil || m.Role != schools.Operator || v.LockedAt == nil {
			return v, err
		}
		// A locked report keeps its figures, but the school may have closed the details of teachers since then.
		open, err := seesTeachers(ctx, q, m.SchoolID)
		if err == nil && !open {
			v.Figures.Overview.hideTeachers()
		}
		return v, err
	}

	huma.Register(s.api, s.sch.Op("listReports", http.MethodGet, "/school/reports", "Laporan sekolah. Selama masa unduh hanya yang terkunci", schools.Evidence),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[reportList], error) {
			m := schools.From(ctx)
			rows, err := s.pool.Query(ctx, reportSQL+lockedOnly(m)+`order by r.created_at desc, r.id limit $2`, m.SchoolID, listLimit)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Report])
			return httpx.OK(reportList{Items: items}), err
		})

	type createInput struct {
		Body struct {
			ReportText
			ID           string `json:"id" format:"uuid"`
			AcademicYear int    `json:"academicYear" minimum:"2000" maximum:"2100"`
			Semester     int    `json:"semester" enum:"1,2"`
		}
	}
	huma.Register(s.api, s.sch.Op("createReport", http.MethodPost, "/school/reports", "Buat draf laporan semester", schools.Staff),
		func(ctx context.Context, in *createInput) (*httpx.Out[Report], error) {
			b := in.Body
			if err := b.clean(); err != nil {
				return nil, err
			}
			if err := httpx.Limit(ctx, s.pool, "report", schools.From(ctx).ID, 60, 24*time.Hour); err != nil {
				return nil, err
			}
			var v Report
			err := s.sch.Change(ctx, schools.Staff, func(tx pgx.Tx, m schools.Member) error {
				tag, err := tx.Exec(ctx, `insert into school_reports (id, school_id, academic_year, semester, title, note, created_by) values ($1, $2, $3, $4, $5, $6, $7) on conflict (id) do nothing`,
					b.ID, m.SchoolID, b.AcademicYear, b.Semester, b.Title, b.Note, m.ID)
				if err != nil {
					return err
				}
				if tag.RowsAffected() > 0 {
					if err := schools.Log(ctx, tx, m, "report.created", &b.ID); err != nil {
						return err
					}
				}
				v, err = oneReport(ctx, tx, m, b.ID)
				return err
			})
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.sch.Op("getReport", http.MethodGet, "/school/reports/{id}", "Satu laporan beserta angkanya", schools.Evidence),
		func(ctx context.Context, in *IDPath) (*httpx.Out[ReportDetail], error) {
			var v ReportDetail
			err := accounts.Snapshot(ctx, s.pool, func(tx pgx.Tx, _ accounts.Account) (err error) {
				v, err = detail(ctx, tx, schools.From(ctx), in.ID)
				return err
			})
			return httpx.OK(v), err
		})

	type updateInput struct {
		IDPath
		Body ReportEdit
	}
	// save writes the text on screen first, so locking never drops an edit that was not saved yet.
	save := func(ctx context.Context, rule schools.Rule, in *updateInput, lock bool) (*httpx.Out[ReportDetail], error) {
		if err := in.Body.clean(); err != nil {
			return nil, err
		}
		var v ReportDetail
		err := s.sch.Change(ctx, rule, func(tx pgx.Tx, m schools.Member) error {
			old, err := oneReport(ctx, tx, m, in.ID)
			switch {
			case err != nil:
				return err
			case old.LockedAt != nil:
				return errReportLocked
			case old.Version != in.Body.Version:
				return httpx.ErrVersion
			}
			action := "report.updated"
			if _, err := tx.Exec(ctx, `update school_reports set title = $2, note = $3, version = version + 1 where id = $1`, in.ID, in.Body.Title, in.Body.Note); err != nil {
				return err
			}
			if lock {
				action = "report.locked"
				f, err := reportFigures(ctx, tx, m, old)
				if err != nil {
					return err
				}
				if _, err := tx.Exec(ctx, `update school_reports set figures = $2, locked_by = $3, locked_at = now() where id = $1`, in.ID, f, m.ID); err != nil {
					return err
				}
			}
			if err := schools.Log(ctx, tx, m, action, &in.ID); err != nil {
				return err
			}
			v, err = detail(ctx, tx, m, in.ID)
			return err
		})
		return httpx.OK(v), err
	}
	huma.Register(s.api, s.sch.Op("updateReport", http.MethodPut, "/school/reports/{id}", "Ubah judul atau catatan draf", schools.Staff),
		func(ctx context.Context, in *updateInput) (*httpx.Out[ReportDetail], error) {
			return save(ctx, schools.Staff, in, false)
		})
	huma.Register(s.api, s.sch.Op("lockReport", http.MethodPost, "/school/reports/{id}/lock", "Kunci laporan. Angkanya tidak berubah lagi", schools.Admins),
		func(ctx context.Context, in *updateInput) (*httpx.Out[ReportDetail], error) {
			return save(ctx, schools.Admins, in, true)
		})

	type exportInput struct {
		IDPath
		Table string `query:"table" enum:"summary,teachers,classes,submissions,notes" doc:"Tabel untuk CSV. Tanpa ini seluruh laporan diunduh sebagai Excel"`
	}
	huma.Register(s.api, s.sch.Op("exportReport", http.MethodGet, "/school/reports/{id}/export", "Unduh laporan terkunci", schools.Evidence),
		func(ctx context.Context, in *exportInput) (*httpx.File, error) {
			var out *httpx.File
			err := s.sch.Share(ctx, schools.Evidence, func(tx pgx.Tx, m schools.Member) error {
				v, err := detail(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				if v.LockedAt == nil {
					return errReportOpen
				}
				name, tables := fmt.Sprintf("Laporan_%d_S%d_%s", v.AcademicYear, v.Semester, v.Title), v.tables(m)
				if in.Table != "" {
					out = httpx.Attachment(name+"_"+in.Table+".csv", "text/csv; charset=utf-8", csv(tables[in.Table]))
				} else {
					body, err := workbook(tables)
					if err != nil {
						return err
					}
					out = httpx.Attachment(name+".xlsx", xlsx.Type, body)
				}
				return schools.Log(ctx, tx, m, "report.exported", &in.ID)
			})
			return out, err
		})
}
