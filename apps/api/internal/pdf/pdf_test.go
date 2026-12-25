package pdf

import (
	"bytes"
	"context"
	"errors"
	"image/jpeg"
	"os"
	"strings"
	"testing"
)

func fixture(t *testing.T) []byte {
	t.Helper()
	body, err := os.ReadFile("../../../../tests/fixtures/pernapasan.pdf")
	if err != nil {
		t.Fatal(err)
	}
	return body
}

func TestReadFindsTextAndChapters(t *testing.T) {
	d, err := Read(fixture(t))
	if err != nil {
		t.Fatal(err)
	}
	if len(d.Pages) != 4 || !strings.Contains(d.Pages[1], "Rambut halus di dalam hidung menyaring debu.") {
		t.Fatalf("%d pages: %q", len(d.Pages), d.Pages)
	}
	if len(d.Sections) != 4 || d.Sections[2] != (Section{First: 3, Last: 3, Title: "Bab 3 Paru-paru"}) {
		t.Fatalf("%+v", d.Sections)
	}
	for _, body := range [][]byte{nil, []byte("bukan pdf"), fixture(t)[:200]} {
		if _, err := Read(body); !errors.Is(err, ErrUnreadable) {
			t.Fatalf("broken file: %v", err)
		}
	}
}

func TestPreviewAndFigures(t *testing.T) {
	body := fixture(t)
	shot, err := Preview(body, 2)
	if err != nil {
		t.Fatal(err)
	}
	if size, err := jpeg.DecodeConfig(bytes.NewReader(shot)); err != nil || size.Height != previewSize {
		t.Fatalf("%+v %v", size, err)
	}
	if _, err := Preview(body, 5); !errors.Is(err, ErrNoPage) {
		t.Fatal(err)
	}
	figures, err := Figures(context.Background(), body, nil)
	if err != nil || len(figures) != 1 || figures[0].Page != 3 || figures[0].Caption != "Gambar 1 Paru-paru dan batang tenggorokan" {
		t.Fatalf("%d figures, %v", len(figures), err)
	}
	// The cut-out holds the picture and its caption, not the paragraphs above it.
	size, err := jpeg.DecodeConfig(bytes.NewReader(figures[0].JPEG))
	if err != nil || size.Width < size.Height || size.Height > figureSize/3 {
		t.Fatalf("%+v %v", size, err)
	}
	if none, err := Figures(context.Background(), body, []int{1, 2}); err != nil || len(none) != 0 {
		t.Fatalf("%d figures, %v", len(none), err)
	}
}

func TestSections(t *testing.T) {
	pages := func(n, length int) []string {
		out := make([]string, n)
		for i := range out {
			out[i] = strings.Repeat("a", length)
		}
		return out
	}
	covers := func(t *testing.T, got []Section, last int) {
		t.Helper()
		next := got[0].First
		for _, s := range got {
			if s.First != next || s.Last < s.First {
				t.Fatalf("gap or overlap: %+v", got)
			}
			next = s.Last + 1
		}
		if next != last+1 {
			t.Fatalf("ends at %d: %+v", next-1, got)
		}
	}
	if got := sections(nil, pages(12, 100)); len(got) != 0 {
		t.Fatalf("a short file needs no parts: %+v", got)
	}
	covers(t, sections(nil, pages(30, 100)), 30)
	long := sections(map[int]string{1: "Bab 1", 11: "Bab 2"}, pages(20, 9000))
	covers(t, long, 20)
	if long[0].Title != "Bab 1 (1)" || long[0].Last != 4 {
		t.Fatalf("%+v", long)
	}
	many := map[int]string{}
	for i := 1; i <= 24; i++ {
		many[i] = "Bab " + strings.Repeat("I", i)
	}
	merged := sections(many, pages(24, 100))
	covers(t, merged, 24)
	if len(merged) != 9 {
		t.Fatalf("%d sections", len(merged))
	}
	if got := sections(nil, pages(2, TextLimit+1)); len(got) != 2 || !got[0].TooLong {
		t.Fatalf("%+v", got)
	}
}
