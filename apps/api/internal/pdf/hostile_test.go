package pdf

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"
)

// file joins numbered objects. PDFium rebuilds the missing cross-reference table by itself.
func file(objects ...string) []byte {
	var out bytes.Buffer
	out.WriteString("%PDF-1.7\n")
	for i, o := range objects {
		fmt.Fprintf(&out, "%d 0 obj\n%s\nendobj\n", i+1, o)
	}
	out.WriteString("trailer << /Root 1 0 R >>\n%%EOF\n")
	return out.Bytes()
}

func stream(dict, body string) string {
	return fmt.Sprintf("<< %s /Length %d >>\nstream\n%s\nendstream", dict, len(body), body)
}

const onePage = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>"

func TestBookmarksThatPointBackEnd(t *testing.T) {
	const page = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] >>"
	for name, marks := range map[string][2]string{
		"siblings": {"/Next 6 0 R", "/Next 5 0 R"},
		"children": {"/First 6 0 R /Last 6 0 R", "/First 5 0 R /Last 5 0 R"},
		"both":     {"/Next 6 0 R /First 5 0 R", "/Next 5 0 R /First 6 0 R"},
	} {
		t.Run(name, func(t *testing.T) {
			body := file("<< /Type /Catalog /Pages 2 0 R /Outlines 4 0 R >>", onePage, page, "<< /First 5 0 R /Last 6 0 R >>",
				"<< /Title (Satu) /Parent 4 0 R /Dest [3 0 R /Fit] "+marks[0]+" >>", "<< /Title (Dua) /Parent 4 0 R /Dest [3 0 R /Fit] "+marks[1]+" >>")
			var found map[int]string
			err := with(body, 20*time.Second, func(d *doc) error { found = d.outline(); return nil })
			if err != nil || found[1] == "" {
				t.Fatalf("%v, %v", found, err)
			}
			if d, err := Read(body); err != nil || len(d.Pages) != 1 {
				t.Fatalf("%+v, %v", d, err)
			}
		})
	}
}

func TestFiguresAreCounted(t *testing.T) {
	var page strings.Builder
	page.WriteString("BT /F 12 Tf 60 90 Td (Gambar 1 Contoh) Tj ET\n")
	for i := range 40 {
		fmt.Fprintf(&page, "q 200 0 0 150 %.2f 110 cm /P Do Q\n", 40+float64(i)/10)
	}
	body := file("<< /Type /Catalog /Pages 2 0 R >>", onePage,
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 4 0 R /Resources << /Font << /F 5 0 R >> /XObject << /P 6 0 R >> >> >>",
		stream("", page.String()), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
		stream("/Type /XObject /Subtype /Image /Width 1 /Height 1 /BitsPerComponent 8 /ColorSpace /DeviceGray", "x"))
	figures, err := Figures(context.Background(), body, nil)
	if err != nil || len(figures) != figuresPerPage {
		t.Fatalf("%d figures, %v", len(figures), err)
	}
}

func TestTooMuchTextIsRefused(t *testing.T) {
	text := "BT /F 1 Tf 10 10 Td " + strings.Repeat("("+strings.Repeat("a", 1000)+") Tj ", 1100) + "ET"
	body := file("<< /Type /Catalog /Pages 2 0 R >>", onePage,
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 4 0 R /Resources << /Font << /F 5 0 R >> >> >>",
		stream("", text), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
	if d, err := Read(body); !errors.Is(err, ErrUnreadable) {
		t.Fatalf("%d pages, %v", len(d.Pages), err)
	}
}

// Each form draws the next one twenty times, so the last one would be drawn billions of times.
func TestASlowPageGivesItsInstanceBack(t *testing.T) {
	objects := []string{"<< /Type /Catalog /Pages 2 0 R >>", onePage,
		"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 4 0 R /Resources << /XObject << /N 5 0 R >> >> >>", stream("", "/N Do")}
	const deep = 8
	for i := range deep {
		if i == deep-1 {
			objects = append(objects, stream("/Type /XObject /Subtype /Form /BBox [0 0 300 400]", "0 0 300 400 re f"))
			break
		}
		objects = append(objects, stream(fmt.Sprintf("/Type /XObject /Subtype /Form /BBox [0 0 300 400] /Resources << /XObject << /N %d 0 R >> >>", 6+i), strings.Repeat("/N Do ", 20)))
	}
	start := time.Now()
	err := with(file(objects...), 2*time.Second, func(d *doc) error {
		_, _, _, err := d.lines(1)
		return err
	})
	if took := time.Since(start); !errors.Is(err, ErrUnreadable) || took > 15*time.Second {
		t.Fatalf("%v after %s", err, took)
	}
	if _, err := Read(fixture(t)); err != nil {
		t.Fatalf("the next file: %v", err)
	}
}
