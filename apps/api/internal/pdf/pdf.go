// Package pdf reads the lesson files teachers upload. PDFium runs inside a WebAssembly sandbox without any file access,
// because these files come from strangers.
package pdf

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"image"
	"image/draw"
	"image/jpeg"
	"math"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/klippa-app/go-pdfium"
	"github.com/klippa-app/go-pdfium/enums"
	"github.com/klippa-app/go-pdfium/references"
	"github.com/klippa-app/go-pdfium/requests"
	"github.com/klippa-app/go-pdfium/responses"
	"github.com/klippa-app/go-pdfium/webassembly"
	"github.com/tetratelabs/wazero"
	"github.com/tetratelabs/wazero/api"
	"github.com/tetratelabs/wazero/experimental"
)

const (
	PageLimit = 100
	// TextLimit is how much text one generation reads, in characters.
	TextLimit = 40_000

	// readLimit is how much text a whole file may hold, far more than a hundred full pages. A small file can unpack into much more.
	readLimit = 1_000_000

	previewSize = 1800
	figureSize  = 1300
)

var (
	ErrUnreadable = errors.New("pdf: unreadable")
	ErrTooLong    = errors.New("pdf: too many pages")
	ErrNoPage     = errors.New("pdf: no such page")
)

// Compiling the module takes several seconds, so it happens once and stays.
var pool = sync.OnceValues(func() (pdfium.Pool, error) {
	// Exception handling is what the library sets by itself. Closing on a finished context is what lets a deadline stop PDFium.
	run := wazero.NewRuntimeConfig().WithCoreFeatures(api.CoreFeaturesV2 | experimental.CoreFeaturesExceptionHandling).WithCloseOnContextDone(true).
		WithMemoryLimitPages(512 << 20 / 65536)
	return webassembly.Init(webassembly.Config{MinIdle: 0, MaxIdle: 1, MaxTotal: 2, FSConfig: wazero.NewFSConfig(), RuntimeConfig: run})
})

// Warm compiles the module ahead of the first file. A failure shows up again when a file is read.
func Warm() { _, _ = pool() }

type doc struct {
	pdfium.Pdfium
	ref   references.FPDF_DOCUMENT
	pages int
}

// How long one file may keep an instance. Files come from strangers, and everyone shares the two instances.
const (
	readTime    = time.Minute
	previewTime = 15 * time.Second
	figureTime  = 2 * time.Minute
)

func with(body []byte, limit time.Duration, fn func(d *doc) error) error {
	p, err := pool()
	if err != nil {
		return err
	}
	in, err := p.GetInstance(time.Minute)
	if err != nil {
		return err
	}
	defer in.Close()
	overdue := time.AfterFunc(limit, func() { _ = in.Kill() })
	defer overdue.Stop()
	opened, err := in.OpenDocument(&requests.OpenDocument{File: &body})
	if err != nil {
		return ErrUnreadable
	}
	defer in.FPDF_CloseDocument(&requests.FPDF_CloseDocument{Document: opened.Document})
	count, err := in.FPDF_GetPageCount(&requests.FPDF_GetPageCount{Document: opened.Document})
	if err != nil || count.PageCount < 1 {
		return ErrUnreadable
	}
	if count.PageCount > PageLimit {
		return ErrTooLong
	}
	return fn(&doc{Pdfium: in, ref: opened.Document, pages: count.PageCount})
}

func (d *doc) page(number int) requests.Page {
	return requests.Page{ByIndex: &requests.PageByIndex{Document: d.ref, Index: number - 1}}
}

// line is one row of text, measured in points from the top left corner of the page.
type line struct {
	text                     string
	left, right, top, bottom float64
	size                     float64
}

// lines joins the text runs of a page into rows, from top to bottom.
func (d *doc) lines(number int) ([]line, float64, float64, error) {
	size, err := d.GetPageSize(&requests.GetPageSize{Page: d.page(number)})
	if err != nil {
		return nil, 0, 0, ErrUnreadable
	}
	found, err := d.GetPageTextStructured(&requests.GetPageTextStructured{Page: d.page(number), Mode: requests.GetPageTextStructuredModeRects, CollectFontInformation: true})
	if err != nil {
		return nil, 0, 0, ErrUnreadable
	}
	var rows []line
	for _, r := range found.Rects {
		if strings.TrimSpace(r.Text) == "" {
			continue
		}
		// PDF pages count upwards, so the larger value is the upper edge.
		at := r.PointPosition
		run := line{text: strings.TrimSpace(r.Text), left: at.Left, right: at.Right, top: size.Height - max(at.Top, at.Bottom), bottom: size.Height - min(at.Top, at.Bottom)}
		run.size = run.bottom - run.top
		if r.FontInformation != nil && r.FontInformation.RenderedSize > 0 {
			run.size = r.FontInformation.RenderedSize
		}
		if n := len(rows); n > 0 && math.Abs(rows[n-1].bottom-run.bottom) <= max(2, run.size*.25) && run.left >= rows[n-1].left {
			last := &rows[n-1]
			last.text += " " + run.text
			last.right, last.top, last.bottom, last.size = max(last.right, run.right), min(last.top, run.top), max(last.bottom, run.bottom), max(last.size, run.size)
			continue
		}
		rows = append(rows, run)
	}
	return rows, size.Width, size.Height, nil
}

// Section is a part of the document that a teacher can pick, such as a chapter.
type Section struct {
	First int    `json:"first"`
	Last  int    `json:"last"`
	Title string `json:"title" doc:"Kosong bila berupa kelompok halaman tanpa judul"`
	// TooLong marks a single stretch of pages with more text than one generation reads.
	TooLong bool `json:"tooLong"`
}

// Document is everything read once, when the file arrives.
type Document struct {
	Pages    []string
	Sections []Section
}

// Read extracts the text of every page and finds the chapters.
func Read(body []byte) (Document, error) {
	var out Document
	err := with(body, readTime, func(d *doc) error {
		headings := d.outline()
		found := map[int]string{}
		left := readLimit
		for number := 1; number <= d.pages; number++ {
			// Counting happens inside the sandbox, before any text reaches this process.
			if left -= d.characters(number); left < 0 {
				return ErrUnreadable
			}
			text, err := d.GetPageText(&requests.GetPageText{Page: d.page(number)})
			if err != nil {
				return ErrUnreadable
			}
			out.Pages = append(out.Pages, clean(text.Text))
			rows, _, _, err := d.lines(number)
			if err != nil {
				return err
			}
			if title := chapter(rows); title != "" {
				found[number] = title
			}
		}
		if len(headings) < 2 {
			headings = found
		}
		out.Sections = sections(headings, out.Pages)
		return nil
	})
	return out, err
}

func (d *doc) characters(number int) int {
	page, err := d.FPDFText_LoadPage(&requests.FPDFText_LoadPage{Page: d.page(number)})
	if err != nil {
		return 0
	}
	defer func() { _, _ = d.FPDFText_ClosePage(&requests.FPDFText_ClosePage{TextPage: page.TextPage}) }()
	count, err := d.FPDFText_CountChars(&requests.FPDFText_CountChars{TextPage: page.TextPage})
	if err != nil {
		return 0
	}
	return count.Count
}

var spaces = regexp.MustCompile(`[ \t\x{00a0}]+`)

func clean(text string) string {
	text = strings.NewReplacer("\r\n", "\n", "\r", "\n", "\x00", "", "\ufffe", "-").Replace(text)
	return strings.TrimSpace(spaces.ReplaceAllString(text, " "))
}

const bookmarkLimit = 200

// outline maps the first page of each bookmark to its title. PDFium does not detect bookmarks that point back at each other,
// so the walk is done here and ends after a fixed number of them.
func (d *doc) outline() map[int]string {
	out := map[int]string{}
	left := bookmarkLimit
	children := func(parent *references.FPDF_BOOKMARK) (list []references.FPDF_BOOKMARK) {
		first, err := d.FPDFBookmark_GetFirstChild(&requests.FPDFBookmark_GetFirstChild{Document: d.ref, Bookmark: parent})
		if err != nil {
			return nil
		}
		for at := first.Bookmark; at != nil && left > 0; left-- {
			list = append(list, *at)
			next, err := d.FPDFBookmark_GetNextSibling(&requests.FPDFBookmark_GetNextSibling{Document: d.ref, Bookmark: *at})
			if err != nil {
				break
			}
			at = next.Bookmark
		}
		return list
	}
	queue := children(nil)
	// A single bookmark on top usually names the whole module.
	if len(queue) == 1 {
		if inner := children(&queue[0]); len(inner) > 0 {
			queue = inner
		}
	}
	for i := 0; i < len(queue); i++ {
		queue = append(queue, children(&queue[i])...)
		mark, err := d.FPDFBookmark_GetTitle(&requests.FPDFBookmark_GetTitle{Bookmark: queue[i]})
		if err != nil {
			continue
		}
		title, number := short(mark.Title, 120), d.target(queue[i])
		if title != "" && number >= 1 && number <= d.pages && out[number] == "" {
			out[number] = title
		}
	}
	return out
}

var chapterLine = regexp.MustCompile(`(?i)^(bab|subbab|pembelajaran|kegiatan belajar)\s+([ivxlcdm]+|\d+)\b`)

func chapter(rows []line) string {
	for _, row := range rows[:min(len(rows), 8)] {
		if chapterLine.MatchString(row.text) {
			return short(row.text, 120)
		}
	}
	return ""
}

func short(text string, limit int) string {
	runes := []rune(strings.Join(strings.Fields(text), " "))
	return strings.TrimSpace(string(runes[:min(len(runes), limit)]))
}

// sections turns headings into page ranges that one generation can read. At most nine remain, so the list stays short.
func sections(headings map[int]string, pages []string) []Section {
	length := func(first, last int) (n int) {
		for _, text := range pages[first-1 : last] {
			n += len([]rune(text)) + 1
		}
		return n
	}
	starts := make([]int, 0, len(headings))
	for number := range headings {
		starts = append(starts, number)
	}
	slices.Sort(starts)
	out := []Section{}
	for i, first := range starts {
		last := len(pages)
		if i+1 < len(starts) {
			last = starts[i+1] - 1
		}
		if first != 1 || last != len(pages) {
			out = append(out, Section{First: first, Last: last, Title: headings[first]})
		}
	}
	if len(out) == 0 && length(1, len(pages)) > TextLimit {
		out = append(out, Section{First: 1, Last: len(pages)})
	}
	if len(out) == 0 && len(pages) > 12 {
		for first := 1; first <= len(pages); first += 8 {
			out = append(out, Section{First: first, Last: min(first+7, len(pages))})
		}
	}
	// A chapter with too much text is cut into parts that fit.
	var fitting []Section
	for _, s := range out {
		if length(s.First, s.Last) <= TextLimit {
			fitting = append(fitting, s)
			continue
		}
		for part, first := 1, s.First; first <= s.Last; part++ {
			last := first
			for last < s.Last && length(first, last+1) <= TextLimit {
				last++
			}
			title := s.Title
			if title != "" {
				title = fmt.Sprintf("%s (%d)", short(title, 110), part)
			}
			fitting = append(fitting, Section{First: first, Last: last, Title: title, TooLong: length(first, last) > TextLimit})
			first = last + 1
		}
	}
	for len(fitting) > 9 {
		best := -1
		for i := range fitting[:len(fitting)-1] {
			n := length(fitting[i].First, fitting[i+1].Last)
			if n <= TextLimit && (best < 0 || n < length(fitting[best].First, fitting[best+1].Last)) {
				best = i
			}
		}
		if best < 0 {
			break
		}
		a, b := fitting[best], fitting[best+1]
		if a.Title != "" && b.Title != "" && a.Title != b.Title {
			from, _, _ := strings.Cut(a.Title, " – ")
			_, to, joined := strings.Cut(b.Title, " – ")
			if !joined {
				to = b.Title
			}
			a.Title = short(from, 50) + " – " + short(to, 50)
		}
		a.Last = b.Last
		fitting = slices.Replace(fitting, best, best+2, a)
	}
	if fitting == nil {
		return []Section{}
	}
	return fitting
}

// target is the page a bookmark opens, or 0.
func (d *doc) target(mark references.FPDF_BOOKMARK) int {
	var dest *references.FPDF_DEST
	if at, err := d.FPDFBookmark_GetDest(&requests.FPDFBookmark_GetDest{Document: d.ref, Bookmark: mark}); err == nil {
		dest = at.Dest
	}
	if dest == nil {
		act, err := d.FPDFBookmark_GetAction(&requests.FPDFBookmark_GetAction{Bookmark: mark})
		if err != nil || act.Action == nil {
			return 0
		}
		at, err := d.FPDFAction_GetDest(&requests.FPDFAction_GetDest{Document: d.ref, Action: *act.Action})
		if err != nil || at.Dest == nil {
			return 0
		}
		dest = at.Dest
	}
	page, err := d.FPDFDest_GetDestPageIndex(&requests.FPDFDest_GetDestPageIndex{Document: d.ref, Dest: *dest})
	if err != nil {
		return 0
	}
	return page.Index + 1
}

func (d *doc) render(number, size int, use func(img image.Image) error) error {
	shot, err := d.RenderPageInPixels(&requests.RenderPageInPixels{Page: d.page(number), Width: size, Height: size})
	if err != nil {
		return ErrUnreadable
	}
	defer shot.Cleanup()
	return use(shot.Result.RenderedImage)
}

func encode(img image.Image) ([]byte, error) {
	var out bytes.Buffer
	err := jpeg.Encode(&out, img, &jpeg.Options{Quality: 88})
	return out.Bytes(), err
}

// Preview draws one page as a JPEG.
func Preview(body []byte, number int) (out []byte, err error) {
	err = with(body, previewTime, func(d *doc) error {
		if number < 1 || number > d.pages {
			return ErrNoPage
		}
		return d.render(number, previewSize, func(img image.Image) (err error) {
			out, err = encode(img)
			return err
		})
	})
	return out, err
}

// A small file can place one picture thousands of times, so the cut-outs held in memory are counted.
const (
	figuresPerPage = 10
	figuresPerFile = 60
)

// Figure is a picture with a caption, cut out of its page.
type Figure struct {
	Page    int
	Caption string
	JPEG    []byte
}

var (
	captionLine = regexp.MustCompile(`(?i)^(gambar|figure|fig\.?|diagram|ilustrasi)\s+\d`)
	creditLine  = regexp.MustCompile(`(?i)^\(?(sumber|source|credit|kredit)\b`)
)

// Figures finds the pictures that carry a caption. A picture without one is usually decoration, and poor evidence for a lesson.
func Figures(ctx context.Context, body []byte, pages []int) ([]Figure, error) {
	var out []Figure
	err := with(body, figureTime, func(d *doc) error {
		for number := 1; number <= d.pages && len(out) < figuresPerFile; number++ {
			if err := ctx.Err(); err != nil {
				return err
			}
			if len(pages) > 0 && !slices.Contains(pages, number) {
				continue
			}
			rows, width, height, err := d.lines(number)
			if err != nil {
				return err
			}
			if !slices.ContainsFunc(rows, func(r line) bool { return captionLine.MatchString(r.text) }) {
				continue
			}
			boxes := d.pictures(number, width, height)
			if len(boxes) == 0 {
				continue
			}
			if err := d.render(number, figureSize, func(img image.Image) error {
				scale := float64(img.Bounds().Dx()) / width
				full := min(len(out)+figuresPerPage, figuresPerFile)
				for _, box := range boxes {
					if len(out) == full {
						break
					}
					caption, area, ok := captioned(rows, box, width, height)
					if !ok {
						continue
					}
					cut := image.Rect(int(area.left*scale)-3, int(area.top*scale)-3, int(area.right*scale)+3, int(area.bottom*scale)+3).Intersect(img.Bounds())
					// The page buffer belongs to the sandbox, so the cut-out needs its own pixels.
					copied := image.NewRGBA(image.Rect(0, 0, cut.Dx(), cut.Dy()))
					draw.Draw(copied, copied.Bounds(), img, cut.Min, draw.Src)
					encoded, err := encode(copied)
					if err != nil {
						return err
					}
					out = append(out, Figure{Page: number, Caption: caption, JPEG: encoded})
				}
				return nil
			}); err != nil {
				return err
			}
		}
		return nil
	})
	return out, err
}

type box struct{ left, right, top, bottom float64 }

// pictures lists images large enough to teach something, without page backgrounds.
func (d *doc) pictures(number int, width, height float64) (out []box) {
	count, err := d.FPDFPage_CountObjects(&requests.FPDFPage_CountObjects{Page: d.page(number)})
	if err != nil {
		return nil
	}
	seen := map[box]bool{}
	for i := range min(count.Count, 5000) {
		obj, err := d.FPDFPage_GetObject(&requests.FPDFPage_GetObject{Page: d.page(number), Index: i})
		if err != nil {
			continue
		}
		kind, err := d.FPDFPageObj_GetType(&requests.FPDFPageObj_GetType{PageObject: obj.PageObject})
		if err != nil || kind.Type != enums.FPDF_PAGEOBJ_IMAGE {
			continue
		}
		var at *responses.FPDFPageObj_GetBounds
		if at, err = d.FPDFPageObj_GetBounds(&requests.FPDFPageObj_GetBounds{PageObject: obj.PageObject}); err != nil {
			continue
		}
		b := box{left: max(0, float64(at.Left)), right: min(width, float64(at.Right)), top: max(0, height-float64(at.Top)), bottom: min(height, height-float64(at.Bottom))}
		if b.right-b.left >= width*.16 && b.bottom-b.top >= height*.08 && b.bottom-b.top <= height*.75 && !seen[b] {
			seen[b] = true
			out = append(out, b)
		}
	}
	return out
}

// captioned looks for a caption right below a picture and returns the area that holds both.
func captioned(rows []line, b box, width, height float64) (string, box, bool) {
	var caption string
	for _, row := range rows {
		if row.left >= b.right || row.right <= b.left || row.top < b.bottom-2 {
			continue
		}
		switch {
		case caption == "" && row.top-b.bottom <= height*.09 && captionLine.MatchString(row.text), caption != "" && creditLine.MatchString(row.text):
			caption = strings.TrimSpace(caption + " " + row.text)
			b.left, b.right, b.bottom = max(0, min(b.left, row.left)), min(width, max(b.right, row.right)), max(b.bottom, row.bottom+row.size*.3)
			continue
		}
		// Anything else ends the caption. Without one, the nearest text belongs to the lesson.
		break
	}
	return short(caption, 440), b, caption != ""
}
