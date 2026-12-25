// Package ai talks to the services that write and draw, and keeps count of what each teacher and school uses.
package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"
)

// Codes of Error. They reach teachers as error codes, so they stay stable.
const (
	Off         = "AI_OFF"
	Denied      = "AI_ACCESS_DENIED"
	Busy        = "AI_BUSY"
	Unavailable = "AI_UNAVAILABLE"
	Refused     = "AI_REFUSED"
	// TooLong means the answer was cut off. Asking about less text helps.
	TooLong = "AI_ANSWER_TOO_LONG"
	Invalid = "AI_ANSWER_INVALID"
	// Unknown means a paid request may or may not have arrived. Sending it again could charge twice.
	Unknown = "AI_REQUEST_UNKNOWN"
	// Pending means an order is still being worked on. It never reaches a teacher.
	Pending = "AI_PENDING"
)

type Error struct {
	Code string
	// Wait is how long a temporary problem deserves. Zero means that trying again will not help.
	Wait time.Duration
}

func (e *Error) Error() string { return "ai: " + e.Code }

// CodeOf returns the code of an Error, or an empty string for anything else.
func CodeOf(err error) string {
	var e *Error
	if errors.As(err, &e) {
		return e.Code
	}
	return ""
}

// WaitOf returns how long to wait before another try, or zero when there is no point.
func WaitOf(err error) time.Duration {
	var e *Error
	if errors.As(err, &e) {
		return e.Wait
	}
	return 0
}

// Request asks for one JSON object. Data goes out as JSON in the user message, because lesson text is data and not instructions.
type Request struct {
	Feature string
	System  string
	Data    any
}

// Usage is what a provider reported about one call. Nil means it reported nothing.
type Usage struct {
	Provider string
	Model    string
	Task     string
	Tokens   *int
	Credits  *float64
}

type Writer interface {
	Write(ctx context.Context, r Request) (json.RawMessage, []Usage, error)
}

// Painter draws one picture. A provider with paid background tasks calls save with the task before it waits,
// so a restart can pick the same task up instead of paying again.
type Painter interface {
	Paint(ctx context.Context, prompt, task string, save func(task string) error) ([]byte, Usage, error)
}

// Reviewer checks that a drawing shows what the lesson is about.
type Reviewer interface {
	Accept(ctx context.Context, picture []byte, title, lesson string, relaxed bool) (bool, Usage, error)
}

// Kit holds the services in use. Painters are ordered from most to least accurate, and Reviewer and Musician may be nil.
type Kit struct {
	Writer   Writer
	Painters []Painter
	Reviewer Reviewer
	Musician Musician
	// Balance asks how many credits are left, and is nil without a service that sells them.
	Balance func(context.Context) (float64, error)
}

const answerLimit = 256 << 10

// Sending is the state of a task between the request and its answer.
const Sending = "sending"

// client never follows redirects, because a redirect would carry the key to another host.
var client = &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return errors.New("redirect refused") }}

// exchange sends JSON and returns the raw answer with its status.
func exchange(ctx context.Context, method, url string, header map[string]string, body any, limit int64) (int, []byte, error) {
	var payload io.Reader
	if body != nil {
		encoded, err := json.Marshal(body)
		if err != nil {
			return 0, nil, err
		}
		payload = bytes.NewReader(encoded)
	}
	r, err := http.NewRequestWithContext(ctx, method, url, payload)
	if err != nil {
		return 0, nil, err
	}
	if body != nil {
		r.Header.Set("Content-Type", "application/json")
	}
	for name, value := range header {
		r.Header.Set(name, value)
	}
	res, err := client.Do(r)
	if err != nil {
		return 0, nil, &Error{Code: Unavailable, Wait: 5 * time.Second}
	}
	defer res.Body.Close()
	out, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err != nil {
		return res.StatusCode, nil, &Error{Code: Unavailable, Wait: 5 * time.Second}
	}
	if int64(len(out)) > limit {
		return res.StatusCode, nil, &Error{Code: Invalid}
	}
	return res.StatusCode, out, nil
}

// refusal translates an HTTP status. Credit and key problems need the operator, so they are not worth another try.
func refusal(status int) error {
	switch {
	case status == http.StatusUnauthorized, status == http.StatusForbidden, status == http.StatusPaymentRequired:
		return &Error{Code: Denied}
	case status == http.StatusTooManyRequests:
		return &Error{Code: Busy, Wait: time.Minute}
	case status >= 500:
		return &Error{Code: Unavailable, Wait: 5 * time.Second}
	case status >= 400:
		return &Error{Code: Invalid}
	}
	return nil
}

// PictureType tells PNG from JPEG, and returns an empty string for anything else.
func PictureType(b []byte) string {
	switch {
	case len(b) < 32:
		return ""
	case bytes.HasPrefix(b, []byte("\x89PNG\r\n\x1a\n")):
		return "image/png"
	case bytes.HasPrefix(b, []byte{0xff, 0xd8, 0xff}) && bytes.HasSuffix(b, []byte{0xff, 0xd9}):
		return "image/jpeg"
	}
	return ""
}
