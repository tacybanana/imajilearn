package official

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
	"github.com/tacybanana/imajilearn/apps/api/internal/xlsx"
)

type archivedMark struct {
	Day        string `json:"day"`
	StudentID  string `json:"studentId"`
	Status     string `json:"status"`
	Source     string `json:"source"`
	RecordedBy string `json:"recordedBy"`
}

type archivedClass struct {
	ID           string               `json:"id"`
	Name         string               `json:"name"`
	AcademicYear int                  `json:"academicYear"`
	Homeroom     *string              `json:"homeroom"`
	Students     []OfficialStudent    `json:"students"`
	Attendance   []archivedMark       `json:"attendance"`
	Assessments  []OfficialAssessment `json:"assessments"`
	Journals     []OfficialJournal    `json:"journals"`
}

// archive is a stable file format. Version 1 belonged to the previous product and stored records as mixed JSON.
type archive struct {
	Format     string          `json:"format"`
	Version    int             `json:"version"`
	ExportedAt time.Time       `json:"exportedAt"`
	School     map[string]any  `json:"school"`
	Classes    []archivedClass `json:"classes"`
}

func collectArchive(ctx context.Context, q db.Q, m schools.Member) (a archive, err error) {
	a = archive{Format: "imajilearn-school-archive", Version: 2, ExportedAt: time.Now().UTC()}
	rows, err := q.Query(ctx, `select id::text, name, npsn, npsn_verified_at is not null as "npsnVerified", district, timezone, academic_year as "academicYear", semester from schools where id = $1`, m.SchoolID)
	if err != nil {
		return a, err
	}
	if a.School, err = pgx.CollectExactlyOneRow(rows, pgx.RowToMap); err != nil {
		return a, err
	}
	classes, err := New(nil, nil, nil).classes(ctx, q, m)
	if err != nil {
		return a, err
	}
	a.Classes = make([]archivedClass, len(classes))
	for i, c := range classes {
		x := archivedClass{ID: c.ID, Name: c.Name, AcademicYear: c.AcademicYear, Homeroom: c.HomeroomName}
		if x.Students, err = students(ctx, q, c.ID); err != nil {
			return a, err
		}
		rows, err := q.Query(ctx, `select to_char(r.day, 'YYYY-MM-DD'), r.student_id, r.status, r.source, a.name from official_attendance r
			join memberships m on m.id = r.recorded_by join accounts a on a.id = m.account_id
			join official_students st on st.id = r.student_id where r.class_id = $1 order by r.day, st.roll_number`, c.ID)
		if err != nil {
			return a, err
		}
		if x.Attendance, err = pgx.CollectRows(rows, pgx.RowToStructByPos[archivedMark]); err != nil {
			return a, err
		}
		if x.Assessments, err = assessments(ctx, q, c.ID); err != nil {
			return a, err
		}
		if x.Journals, err = journals(ctx, q, c.ID); err != nil {
			return a, err
		}
		a.Classes[i] = x
	}
	return a, nil
}

func (a archive) workbook() ([]byte, error) {
	states := map[string]string{"H": "Hadir", "S": "Sakit", "I": "Izin", "A": "Alpa"}
	classes := [][]any{{"Tahun ajaran", "Kelas", "Guru kelas"}}
	roster := [][]any{{"Tahun ajaran", "Kelas", "Nama siswa", "Nomor absen", "Status"}}
	scores := [][]any{{"Tahun ajaran", "Kelas", "Tanggal", "Penilaian", "Nama siswa", "Nomor absen", "Nilai", "Dicatat oleh"}}
	presence := [][]any{{"Tahun ajaran", "Kelas", "Tanggal", "Nama siswa", "Nomor absen", "Presensi", "Dicatat oleh"}}
	notes := [][]any{{"Tahun ajaran", "Kelas", "Tanggal", "Topik", "Kegiatan pembelajaran", "Dicatat oleh"}}
	for _, c := range a.Classes {
		year := fmt.Sprintf("%d/%d", c.AcademicYear, c.AcademicYear+1)
		homeroom := ""
		if c.Homeroom != nil {
			homeroom = *c.Homeroom
		}
		classes = append(classes, []any{year, c.Name, homeroom})
		byID := map[string]OfficialStudent{}
		for _, s := range c.Students {
			byID[s.ID] = s
			status := "Aktif"
			if !s.Active {
				status = "Tidak aktif"
			}
			roster = append(roster, []any{year, c.Name, s.Name, s.RollNumber, status})
		}
		for _, r := range c.Attendance {
			presence = append(presence, []any{year, c.Name, r.Day, byID[r.StudentID].Name, byID[r.StudentID].RollNumber, states[r.Status], r.RecordedBy})
		}
		for _, x := range c.Assessments {
			for _, v := range x.Scores {
				scores = append(scores, []any{year, c.Name, x.Day, x.Title, byID[v.StudentID].Name, byID[v.StudentID].RollNumber, v.Value, x.RecordedBy})
			}
		}
		for _, j := range c.Journals {
			notes = append(notes, []any{year, c.Name, j.Day, j.Title, j.Note, j.RecordedBy})
		}
	}
	return xlsx.Write([]xlsx.Sheet{{Name: "Kelas", Rows: classes}, {Name: "Siswa", Rows: roster}, {Name: "Nilai", Rows: scores}, {Name: "Presensi", Rows: presence}, {Name: "Jurnal", Rows: notes}})
}

func (s *Service) registerArchive() {
	type archiveInput struct {
		Format string `query:"format" enum:"json,xlsx" default:"xlsx"`
	}
	huma.Register(s.api, s.sch.Op("downloadArchive", http.MethodGet, "/school/archive", "Unduh arsip kelas resmi, juga selama masa unduh", schools.Archive),
		func(ctx context.Context, in *archiveInput) (*httpx.File, error) {
			if err := httpx.Limit(ctx, s.pool, "archive", schools.From(ctx).SchoolID, 20, time.Hour); err != nil {
				return nil, err
			}
			var a archive
			// The file is written afterwards, so that a large school does not hold a database connection meanwhile.
			err := s.sch.Share(ctx, schools.Archive, func(tx pgx.Tx, m schools.Member) (err error) {
				if a, err = collectArchive(ctx, tx, m); err != nil {
					return err
				}
				return schools.Log(ctx, tx, m, "archive.downloaded", nil)
			})
			if err != nil {
				return nil, err
			}
			contentType, render := xlsx.Type, a.workbook
			if in.Format == "json" {
				contentType, render = "application/json; charset=utf-8", func() ([]byte, error) { return json.Marshal(a) }
			}
			body, err := render()
			if err != nil {
				return nil, err
			}
			return httpx.Attachment(fmt.Sprintf("Arsip_Sekolah_%s.%s", a.ExportedAt.Format(time.DateOnly), in.Format), contentType, body), nil
		})
}
