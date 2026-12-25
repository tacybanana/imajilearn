package httpx

import (
	"fmt"
	"strings"
)

// File is a download response.
type File struct {
	Type        string `header:"Content-Type"`
	Disposition string `header:"Content-Disposition"`
	Body        []byte
}

// Attachment keeps only plain characters of the name, because it may contain what a teacher typed.
func Attachment(name, contentType string, body []byte) *File {
	safe := strings.Map(func(r rune) rune {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9', r == '.', r == '-':
			return r
		}
		return '_'
	}, name)
	return &File{Type: contentType, Disposition: fmt.Sprintf(`attachment; filename="%s"`, safe), Body: body}
}
