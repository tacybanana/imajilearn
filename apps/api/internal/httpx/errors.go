// Package httpx holds the HTTP conventions shared by every module: errors, middleware and rate limits.
package httpx

import (
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/validation"
)

type Error struct {
	status int
	Detail ErrorDetail `json:"error"`
}

type ErrorDetail struct {
	Code      string            `json:"code" doc:"Kode stabil untuk klien"`
	Message   string            `json:"message" doc:"Pesan yang boleh ditampilkan"`
	Fields    map[string]string `json:"fields,omitempty" doc:"Pesan per isian"`
	Count     int               `json:"count,omitempty" doc:"Angka untuk pesan yang ditulis klien, misalnya sisa percobaan atau menit"`
	RequestID string            `json:"requestId,omitempty"`
}

func (e *Error) Error() string  { return e.Detail.Code + ": " + e.Detail.Message }
func (e *Error) GetStatus() int { return e.status }

func Fail(status int, code, message string) *Error {
	return &Error{status: status, Detail: ErrorDetail{Code: code, Message: message}}
}

func FailField(field, message string) *Error {
	e := Fail(http.StatusUnprocessableEntity, "VALIDATION_FAILED", message)
	e.Detail.Fields = map[string]string{field: message}
	return e
}

// WithCount returns a copy, because errors are shared between requests.
func (e *Error) WithCount(n int) *Error {
	c := *e
	c.Detail.Count = n
	return &c
}

var (
	ErrUnauthenticated = Fail(http.StatusUnauthorized, "UNAUTHENTICATED", "Masuk untuk melanjutkan.")
	ErrForbidden       = Fail(http.StatusForbidden, "FORBIDDEN", "Akun ini tidak punya akses ke tindakan tersebut.")
	ErrNotFound        = Fail(http.StatusNotFound, "NOT_FOUND", "Data tidak ditemukan.")
	ErrVersion         = Fail(http.StatusConflict, "VERSION_CONFLICT", "Data sudah berubah. Muat ulang sebelum menyimpan.")
	ErrTooMany         = Fail(http.StatusTooManyRequests, "RATE_LIMITED", "Terlalu banyak percobaan. Tunggu sebentar.")
)

// IsCode reports whether err is an API error with the given code.
func IsCode(err error, code string) bool {
	var e *Error
	return errors.As(err, &e) && e.Detail.Code == code
}

const requiredSuffix = " wajib diisi"

func init() {
	huma.DefaultArrayNullable = false
	huma.NewError = func(status int, msg string, errs ...error) huma.StatusError {
		return convert(nil, status, errs)
	}
	huma.NewErrorWithContext = func(ctx huma.Context, status int, msg string, errs ...error) huma.StatusError {
		return convert(ctx, status, errs)
	}
	validation.MsgExpectedRequiredProperty = "%s" + requiredSuffix
	validation.MsgExpectedMinLength = "Minimal %d karakter"
	validation.MsgExpectedMaxLength = "Maksimal %d karakter"
	validation.MsgExpectedMinimumNumber = "Minimal %v"
	validation.MsgExpectedMaximumNumber = "Maksimal %v"
	validation.MsgExpectedMinItems = "Isi minimal %d"
	validation.MsgExpectedMaxItems = "Maksimal %d"
	validation.MsgExpectedOneOf = "Pilih salah satu: %s"
	validation.MsgExpectedRFC3339Date = "Format tanggal belum benar"
	validation.MsgExpectedMatchPattern = "Format belum sesuai (%s)"
	validation.MsgExpectedBePattern = "Format belum sesuai (%s)"
	validation.MsgUnexpectedProperty = "Isian tidak dikenal"
}

func convert(ctx huma.Context, status int, errs []error) huma.StatusError {
	for _, err := range errs {
		var e *Error
		if errors.As(err, &e) {
			return e
		}
	}
	if status >= 500 {
		attrs := []any{"error", errors.Join(errs...)}
		if ctx != nil {
			attrs = append(attrs, "requestId", RequestID(ctx.Context()), "route", ctx.Operation().Path)
		}
		slog.Error("request failed", attrs...)
		return Fail(status, "INTERNAL", "Terjadi kendala di server. Coba lagi.")
	}
	e := Fail(status, "INVALID_REQUEST", "Permintaan tidak dapat diproses.")
	switch status {
	case http.StatusUnprocessableEntity:
		e.Detail.Code, e.Detail.Message = "VALIDATION_FAILED", "Periksa kembali isian."
	case http.StatusRequestEntityTooLarge:
		e.Detail.Code, e.Detail.Message = "BODY_TOO_LARGE", "Ukuran kiriman terlalu besar."
	}
	for _, err := range errs {
		var d *huma.ErrorDetail
		if !errors.As(err, &d) {
			continue
		}
		if e.Detail.Fields == nil {
			e.Detail.Fields = map[string]string{}
		}
		field, message := strings.TrimPrefix(strings.TrimPrefix(d.Location, "body"), "."), d.Message
		// A missing property is reported on its parent, so its own name only appears in the message.
		if name, ok := strings.CutSuffix(message, requiredSuffix); ok {
			field, message = strings.TrimPrefix(field+"."+name, "."), "Wajib diisi"
		}
		e.Detail.Fields[field] = message
	}
	return e
}

func withRequestID(ctx huma.Context, _ string, v any) (any, error) {
	if e, ok := v.(*Error); ok {
		// Package-level errors are shared between requests, so the ID goes on a copy.
		c := *e
		c.Detail.RequestID = RequestID(ctx.Context())
		return &c, nil
	}
	return v, nil
}
