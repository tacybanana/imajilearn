// Package mail sends transactional email through Resend, or keeps it on disk during development.
package mail

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"html"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type Message struct {
	To      string `json:"to"`
	Subject string `json:"subject"`
	Text    string `json:"text"`
	HTML    string `json:"html"`
	// Key makes retries safe: Resend drops a second message with the same key.
	Key string `json:"key"`
}

type Sender interface {
	Send(context.Context, Message) error
}

// Compose builds matching text and HTML bodies. Every value is escaped because names come from users.
func Compose(to, key, subject string, paragraphs []string, label, url string) Message {
	var text, body strings.Builder
	for _, p := range paragraphs {
		text.WriteString(p + "\n\n")
		body.WriteString(`<p style="margin:0 0 16px">` + html.EscapeString(p) + `</p>`)
	}
	if url != "" {
		text.WriteString(label + ":\n" + url + "\n")
		fmt.Fprintf(&body, `<p style="margin:24px 0"><a href="%s" style="background:#243e43;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700">%s</a></p><p style="margin:0;color:#566a6d;font-size:13px;word-break:break-all">%s</p>`,
			html.EscapeString(url), html.EscapeString(label), html.EscapeString(url))
	}
	return Message{To: to, Key: key, Subject: subject, Text: text.String(), HTML: `<!doctype html><html lang="id"><body style="margin:0;padding:32px 20px;background:#fdfaf3;color:#243e43;font:16px/1.6 system-ui,sans-serif"><div style="max-width:520px;margin:0 auto"><h1 style="margin:0 0 20px;font-size:22px">` +
		html.EscapeString(subject) + `</h1>` + body.String() + `</div></body></html>`}
}

type Resend struct {
	APIKey string
	From   string
	URL    string
	Client *http.Client
}

func NewResend(key, from string) *Resend {
	return &Resend{APIKey: key, From: from, URL: "https://api.resend.com/emails", Client: &http.Client{Timeout: 15 * time.Second}}
}

func (s *Resend) Send(ctx context.Context, m Message) error {
	body, err := json.Marshal(map[string]any{"from": s.From, "to": []string{m.To}, "subject": m.Subject, "text": m.Text, "html": m.HTML})
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.URL, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+s.APIKey)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Idempotency-Key", m.Key)
	res, err := s.Client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(res.Body, 1<<16))
	if res.StatusCode >= 300 {
		// The response body can repeat the recipient, so only the status is reported.
		return fmt.Errorf("resend answered %d", res.StatusCode)
	}
	return nil
}

// Local writes each message to a folder so links can be opened without sending email.
type Local struct{ Dir string }

func (s Local) Send(_ context.Context, m Message) error {
	if err := os.MkdirAll(s.Dir, 0o700); err != nil {
		return err
	}
	body, err := json.MarshalIndent(m, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(s.Dir, fmt.Sprintf("%d.json", time.Now().UnixNano())), body, 0o600)
}

// Memory keeps messages for tests.
type Memory struct {
	mu   sync.Mutex
	sent []Message
	Fail error
}

func (s *Memory) Send(_ context.Context, m Message) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.Fail != nil {
		return s.Fail
	}
	s.sent = append(s.sent, m)
	return nil
}

// Take returns and clears the captured messages.
func (s *Memory) Take() []Message {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := s.sent
	s.sent = nil
	return out
}
