package studio

import (
	"context"
	"errors"
	"fmt"
	"math"
	"net/http"
	"reflect"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

type Crossword struct {
	Entries []CrosswordEntry `json:"entries" maxItems:"30"`
	Spares  []CrosswordEntry `json:"spares" maxItems:"30" doc:"Kata lain dari materi yang belum dipakai"`
	Grid    CrosswordGrid    `json:"grid" doc:"Dihitung server dari jawaban"`
}

type FoldablePanel struct {
	ID          string `json:"id" maxLength:"100"`
	FrontTitle  string `json:"frontTitle"`
	FrontPrompt string `json:"frontPrompt"`
	InsideTitle string `json:"insideTitle"`
	InsideText  string `json:"insideText"`
	Answer      string `json:"answer"`
}

type Foldable struct {
	Panels    []FoldablePanel `json:"panels"`
	Steps     []string        `json:"steps" doc:"Langkah gunting, lipat, dan tempel"`
	Questions []string        `json:"questions" doc:"Pertanyaan pemantik untuk guru"`
	Rubric    []string        `json:"rubric"`
}

type MatchingPair struct {
	ID    string `json:"id" maxLength:"100"`
	Left  string `json:"left"`
	Right string `json:"right"`
}

type Matching struct {
	Pairs []MatchingPair `json:"pairs"`
}

type PictureLabel struct {
	ID     string `json:"id" maxLength:"100"`
	Clue   string `json:"clue"`
	Answer string `json:"answer"`
}

type Labeling struct {
	Title   string         `json:"title"`
	Caption string         `json:"caption"`
	Labels  []PictureLabel `json:"labels"`
}

type ObservationQuestion struct {
	ID     string `json:"id" maxLength:"100"`
	Prompt string `json:"prompt"`
	Answer string `json:"answer"`
}

type Observation struct {
	Objective string                `json:"objective"`
	Supplies  []string              `json:"supplies"`
	Steps     []string              `json:"steps"`
	Columns   []string              `json:"columns"`
	Rows      int                   `json:"rows"`
	Examples  [][]string            `json:"examples" doc:"Contoh isian tabel untuk guru"`
	Questions []ObservationQuestion `json:"questions"`
}

// Worksheet holds the settings, and after generation the one section that belongs to its type.
type Worksheet struct {
	Type        string `json:"type" enum:"crossword,foldable,matching,labeling,observation"`
	Difficulty  string `json:"difficulty" enum:"easy,medium,hard,mixed"`
	Count       int    `json:"count"`
	Template    string `json:"template" enum:",flap3,flap4,accordion,flipBook" doc:"Hanya untuk lipat-lipatan"`
	Illustrated bool   `json:"illustrated"`
	WordBank    bool   `json:"wordBank"`
	Instruction string `json:"instruction"`
	Notes       string `json:"notes" doc:"Catatan untuk guru"`
	Picture     string `json:"picture" enum:",ready,failed" doc:"Diatur server"`

	Crossword   *Crossword   `json:"crossword,omitempty"`
	Foldable    *Foldable    `json:"foldable,omitempty"`
	Matching    *Matching    `json:"matching,omitempty"`
	Labeling    *Labeling    `json:"labeling,omitempty"`
	Observation *Observation `json:"observation,omitempty"`
}

type foldableTemplate struct {
	least, most            int
	prompt, inside, answer int
	instruction            string
	shape                  string
	steps                  []string
}

func cutFoldGlue(pieces, glue, last string) []string {
	return []string{
		"Gunting " + pieces + " mengikuti garis putus-putus. AREA LEM ikut digunting bersama bagiannya, jangan dipotong lepas.",
		"Lipat pada garis titik-titik berlabel LIPAT.",
		"Oleskan lem hanya pada AREA LEM, lalu tempel " + glue + " di buku tulis.",
		last,
	}
}

var flapSteps = cutFoldGlue("kedua bagian", "bagian isi", "Tempel strip flap tepat di atas bagian isi agar setiap flap menutup isinya.")

// The limits keep every text inside its printed box.
var foldableTemplates = map[string]foldableTemplate{
	"flap3": {3, 3, 80, 220, 220, "Baca judul di setiap flap, lalu buka flap untuk menulis atau membaca penjelasannya.",
		"Tiga flap sejajar. Setiap panel memuat satu bagian utama atau satu jenis.", flapSteps},
	"flap4": {4, 4, 80, 180, 180, "Cocokkan judul di luar flap dengan isi di bawahnya, lalu lengkapi bagian yang kosong.",
		"Empat flap sejajar. Setiap panel memuat satu tahap atau unsur.", flapSteps},
	"accordion": {4, 6, 60, 160, 160, "Baca setiap lipatan secara berurutan dan lengkapi bagian yang rumpang.",
		"Buku lipat zig-zag. Panel mengikuti urutan peristiwa atau proses. insideText boleh memuat satu rumpang bertanda ____ yang jawabannya ada di answer.",
		cutFoldGlue("strip", "lipatan terakhir", "Lipat bolak-balik seperti kipas mengikuti tanda KE DEPAN dan KE BELAKANG.")},
	"flipBook": {2, 4, 60, 140, 160, "Buka setiap lapisan dari atas dan tulis penjelasannya di bawah judul.",
		"Flip-book bertingkat. Panel berjalan dari konsep umum ke rinci, misalnya pengertian, ciri, lalu contoh.", []string{
			"Gunting setiap lapisan mengikuti garis putus-putus.", "Susun lapisan dari yang terpendek di atas sampai yang terpanjang di bawah.",
			"Rekatkan semua lapisan pada AREA LEM di tepi atas.", "Tempel lapisan paling bawah di buku tulis.",
		}},
}

var worksheetTypes = map[string]struct {
	name        string
	least, most int
	instruction string
}{
	"crossword":   {"Teka-Teki Silang", 5, 15, "Isilah kotak-kotak di bawah ini dengan jawaban yang tepat sesuai petunjuk Mendatar dan Menurun."},
	"foldable":    {"Lipat-lipatan", 0, 0, ""},
	"matching":    {"Menjodohkan", 4, 10, "Tarik garis dari setiap pernyataan di kolom kiri ke pasangan yang tepat di kolom kanan."},
	"labeling":    {"Melabeli Gambar", 3, 8, "Amati gambar, lalu tulis nama bagian yang ditunjuk setiap nomor pada kotak label."},
	"observation": {"Pengamatan Terstruktur", 2, 5, "Lakukan pengamatan sesuai langkah, catat hasilnya pada tabel, lalu jawab pertanyaan."},
}

func (w *Worksheet) counts() (least, most int) {
	if w.Type == "foldable" {
		return foldableTemplates[w.Template].least, foldableTemplates[w.Template].most
	}
	return worksheetTypes[w.Type].least, worksheetTypes[w.Type].most
}

var worksheets = docKind[Worksheet]{
	kind: "worksheet", path: "/worksheets", name: "Worksheet", limit: 20, mostSources: 1,
	tally:    func(w Worksheet) (string, int) { return w.variety(), w.items() },
	prepare:  prepareWorksheet,
	generate: fillWorksheet,
}

func (w *Worksheet) variety() string {
	if w.Type == "foldable" {
		return w.Template
	}
	return w.Type
}

func (w *Worksheet) items() int {
	switch {
	case w.Crossword != nil:
		return len(w.Crossword.Grid.Words)
	case w.Foldable != nil:
		return len(w.Foldable.Panels)
	case w.Matching != nil:
		return len(w.Matching.Pairs)
	case w.Labeling != nil:
		return len(w.Labeling.Labels)
	case w.Observation != nil:
		return len(w.Observation.Questions)
	}
	return w.Count
}

func prepareWorksheet(_ context.Context, _ db.Q, _ string, v, old *Document[Worksheet]) error {
	w := &v.Body
	if old == nil {
		if len(v.Sources) == 0 {
			return errSources
		}
		if (w.Type == "foldable") != (w.Template != "") {
			return httpx.FailField("template", "Pilih template hanya untuk lipat-lipatan.")
		}
		if least, most := w.counts(); w.Count < least || w.Count > most {
			return httpx.FailField("count", fmt.Sprintf("Isi %d sampai %d butir.", least, most))
		}
		*w = Worksheet{Type: w.Type, Difficulty: w.Difficulty, Count: w.Count, Template: w.Template,
			Illustrated: w.Illustrated && w.pictured(), WordBank: w.WordBank && (w.Type == "crossword" || w.Type == "labeling")}
		if v.Title == "" {
			v.Title = worksheetTypes[w.Type].name
			if topic := strings.TrimSpace(v.Sources[0].Title); topic != "" {
				v.Title += " · " + topic
			} else if v.Subject != "" {
				v.Title += " · " + v.Subject
			}
			v.Title = oneLine(v.Title, 120)
		}
		return nil
	}
	if v.Title == "" {
		return httpx.FailField("title", "Isi judul LKPD.")
	}
	edited, before := *w, old.Body
	*w = before
	if !before.written() {
		return nil
	}
	w.Instruction, w.Notes, w.WordBank = edited.Instruction, edited.Notes, edited.WordBank
	w.Crossword, w.Foldable, w.Matching, w.Labeling, w.Observation = edited.Crossword, edited.Foldable, edited.Matching, edited.Labeling, edited.Observation
	w.tidy()
	if field, problem := w.problem(); problem != "" {
		return httpx.FailField(field, problem)
	}
	return nil
}

// pictured tells whether this type has a place for a picture.
func (w *Worksheet) pictured() bool { return w.Type == "foldable" || w.Type == "labeling" }

// written tells whether the section of this type is there, and no other one.
func (w *Worksheet) written() bool {
	have := map[string]bool{"crossword": w.Crossword != nil, "foldable": w.Foldable != nil, "matching": w.Matching != nil, "labeling": w.Labeling != nil, "observation": w.Observation != nil}
	n := 0
	for _, there := range have {
		if there {
			n++
		}
	}
	return have[w.Type] && n == 1
}

// tidy trims every text, gives new items an ID and lays the crossword anew.
func (w *Worksheet) tidy() {
	trimAll(reflect.ValueOf(w).Elem())
	if w.Instruction == "" {
		if w.Instruction = worksheetTypes[w.Type].instruction; w.Type == "foldable" {
			w.Instruction = foldableTemplates[w.Template].instruction
		}
	}
	if c := w.Crossword; c != nil {
		used := map[string]bool{}
		for _, e := range c.Entries {
			used[lettersOf(e.Answer)] = true
		}
		spares := []CrosswordEntry{}
		for _, e := range c.Spares {
			if !used[lettersOf(e.Answer)] {
				spares = append(spares, e)
			}
		}
		c.Spares = spares
		c.Grid = layCrossword(c.Entries, len(c.Entries), shortestWord, longestWord)
	}
}

// trimAll walks through the texts of a section. A field named ID gets a new value when it is empty or already taken within its list.
func trimAll(v reflect.Value) {
	switch v.Kind() {
	case reflect.String:
		v.SetString(cleanText(v.String()))
	case reflect.Pointer:
		if !v.IsNil() {
			trimAll(v.Elem())
		}
	case reflect.Struct:
		for i := range v.NumField() {
			trimAll(v.Field(i))
		}
	case reflect.Slice:
		taken := map[string]bool{}
		for i := range v.Len() {
			item := v.Index(i)
			trimAll(item)
			if item.Kind() != reflect.Struct {
				continue
			}
			if id := item.FieldByName("ID"); id.IsValid() {
				if id.String() == "" || taken[id.String()] {
					id.SetString(uuid.NewString())
				}
				taken[id.String()] = true
			}
		}
	}
}

// checks remembers the first rule that was broken.
type checks struct{ field, problem string }

func (c *checks) fail(field, problem string, args ...any) {
	if c.problem == "" {
		c.field, c.problem = field, fmt.Sprintf(problem, args...)
	}
}

func (c *checks) text(field, value string, limit int, required bool) {
	if required && value == "" {
		c.fail(field, "Wajib diisi.")
	}
	if len([]rune(value)) > limit {
		c.fail(field, "Maksimal %d karakter.", limit)
	}
}

func (c *checks) count(field string, n, least, most int) {
	if n < least || n > most {
		c.fail(field, "Isi %d sampai %d butir.", least, most)
	}
}

func (c *checks) list(field string, values []string, least, most, limit int) {
	c.count(field, len(values), least, most)
	for i, value := range values {
		c.text(fmt.Sprintf("%s.%d", field, i), value, limit, true)
	}
}

// problem names the first part that would not fit on the printed sheet.
func (w *Worksheet) problem() (field, problem string) {
	var c checks
	if !w.written() {
		return "type", "Isi tidak cocok dengan jenis LKPD."
	}
	c.text("instruction", w.Instruction, 300, false)
	c.text("notes", w.Notes, 500, false)
	switch w.Type {
	case "crossword":
		c.count("entries", len(w.Crossword.Entries), 1, 30)
		for i, e := range w.Crossword.Entries {
			c.text(fmt.Sprintf("entries.%d.answer", i), e.Answer, 40, true)
		}
		if len(w.Crossword.Grid.Words) == 0 {
			c.fail("entries", "Gunakan kata 3 sampai 14 huruf A sampai Z yang saling bersilangan.")
		}
	case "foldable":
		w.Foldable.check(&c, foldableTemplates[w.Template])
	case "matching":
		c.count("pairs", len(w.Matching.Pairs), 4, 10)
		left, right := map[string]bool{}, map[string]bool{}
		for i, p := range w.Matching.Pairs {
			at := fmt.Sprintf("pairs.%d.", i)
			c.text(at+"left", p.Left, 80, true)
			c.text(at+"right", p.Right, 120, true)
			// The same text twice would have two right answers.
			c.once(at+"left", p.Left, left)
			c.once(at+"right", p.Right, right)
		}
	case "labeling":
		l := w.Labeling
		c.text("title", l.Title, 80, false)
		c.text("caption", l.Caption, 200, false)
		c.count("labels", len(l.Labels), 3, 8)
		answers := map[string]bool{}
		for i, label := range l.Labels {
			at := fmt.Sprintf("labels.%d.", i)
			c.text(at+"answer", label.Answer, 40, true)
			c.text(at+"clue", label.Clue, 120, false)
			c.once(at+"answer", label.Answer, answers)
		}
	case "observation":
		w.Observation.check(&c)
	}
	return c.field, c.problem
}

func (c *checks) once(field, value string, seen map[string]bool) {
	key := strings.ToLower(flat(value))
	if seen[key] {
		c.fail(field, "Isi ini sudah dipakai di nomor lain.")
	}
	seen[key] = true
}

func (f *Foldable) check(c *checks, t foldableTemplate) {
	c.count("panels", len(f.Panels), t.least, t.most)
	for i, p := range f.Panels {
		at := fmt.Sprintf("panels.%d.", i)
		c.text(at+"frontTitle", p.FrontTitle, 40, true)
		c.text(at+"frontPrompt", p.FrontPrompt, t.prompt, false)
		c.text(at+"insideTitle", p.InsideTitle, 40, false)
		c.text(at+"insideText", p.InsideText, t.inside, false)
		c.text(at+"answer", p.Answer, t.answer, false)
	}
	c.list("steps", f.Steps, 1, 6, 160)
	c.list("questions", f.Questions, 0, 4, 160)
	c.list("rubric", f.Rubric, 0, 4, 160)
}

func (o *Observation) check(c *checks) {
	c.text("objective", o.Objective, 200, true)
	c.list("supplies", o.Supplies, 0, 8, 80)
	c.list("steps", o.Steps, 1, 8, 160)
	c.list("columns", o.Columns, 2, 5, 40)
	c.count("rows", o.Rows, 3, 8)
	c.count("examples", len(o.Examples), 0, o.Rows)
	for i, row := range o.Examples {
		at := fmt.Sprintf("examples.%d", i)
		c.count(at, len(row), len(o.Columns), len(o.Columns))
		for n, cell := range row {
			c.text(fmt.Sprintf("%s.%d", at, n), cell, 80, false)
		}
	}
	c.count("questions", len(o.Questions), 2, 5)
	for i, q := range o.Questions {
		at := fmt.Sprintf("questions.%d.", i)
		c.text(at+"prompt", q.Prompt, 200, true)
		c.text(at+"answer", q.Answer, 300, false)
	}
}

type crosswordPreview struct {
	Body struct {
		Entries []CrosswordEntry `json:"entries" maxItems:"30"`
	}
}

func (s *Service) registerWorksheets() {
	registerDocuments(s, worksheets)

	huma.Register(s.api, s.writing("previewCrossword", http.MethodPost, "/worksheets/crossword", "Susun kotak teka-teki dari daftar kata tanpa menyimpannya"),
		func(_ context.Context, in *crosswordPreview) (*httpx.Out[CrosswordGrid], error) {
			return httpx.OK(layCrossword(in.Body.Entries, math.MaxInt, shortestWord, longestWord)), nil
		})

	huma.Register(s.api, s.reading("getWorksheetPicture", "/worksheets/{id}/picture", "Sampul atau gambar yang dilabeli"),
		func(ctx context.Context, in *DocumentPath) (*Picture, error) {
			var body []byte
			err := s.pool.QueryRow(ctx, `select p.body from document_pictures p join documents d on d.id = p.document_id
				where d.id = $1 and d.account_id = $2 and p.body is not null`, in.ID, accounts.From(ctx).ID).Scan(&body)
			if errors.Is(err, pgx.ErrNoRows) {
				return nil, errDocument
			}
			if err != nil {
				return nil, err
			}
			return pictureOf(ai.PictureType(body), body), nil
		})
}
