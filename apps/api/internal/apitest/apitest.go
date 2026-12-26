// Package apitest drives the real HTTP handler against an isolated database.
package apitest

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
	"github.com/tacybanana/imajilearn/apps/api/internal/server"
	"github.com/tacybanana/imajilearn/apps/api/internal/testdb"
)

const Password = "kata-sandi-uji"

type App struct {
	T      testing.TB
	URL    string
	Pool   *pgxpool.Pool
	Mail   *mail.Memory
	Config config.Config
	// AI can be changed between requests.
	AI     *ai.Kit
	server *server.Server
}

// New starts the API. Configure functions run before start-up.
func New(t testing.TB, configure ...func(*config.Config)) *App {
	t.Helper()
	cfg := config.Contract()
	cfg.SimulatePayments = true
	cfg.PlatformAdmins = []string{""}
	for _, f := range configure {
		f(&cfg)
	}
	app := &App{T: t, Pool: testdb.New(t), Mail: &mail.Memory{}, Config: cfg, AI: ai.Fixture()}
	s, err := server.New(cfg, server.Deps{Pool: app.Pool, Mail: app.Mail, AI: app.AI})
	if err != nil {
		t.Fatal(err)
	}
	ts := httptest.NewServer(s)
	t.Cleanup(ts.Close)
	app.URL, app.server = ts.URL, s
	return app
}

// Admit makes an account a Super Admin. The API shares this list, because account IDs only exist once it runs.
func (a *App) Admit(c *Client) { a.Config.PlatformAdmins[0] = c.ID }

// Work finishes everything that waits in the studio queue, and returns how many times it picked up a job.
func (a *App) Work() (n int) {
	a.T.Helper()
	for {
		worked, err := a.server.Studio.Work(context.Background())
		if err != nil {
			a.T.Fatal(err)
		}
		if !worked {
			return n
		}
		n++
	}
}

// Upload sends a multipart form. A file is skipped when its name is empty.
func (c *Client) Upload(path string, fields map[string]string, fileName string, file []byte) *Response {
	c.app.T.Helper()
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	for name, value := range fields {
		_ = form.WriteField(name, value)
	}
	if fileName != "" {
		part, err := form.CreateFormFile("file", fileName)
		if err != nil {
			c.app.T.Fatal(err)
		}
		_, _ = part.Write(file)
	}
	_ = form.Close()
	r, err := c.send(http.MethodPost, path, form.FormDataContentType(), &body)
	if err != nil {
		c.app.T.Fatal(err)
	}
	return r
}

// Exec runs SQL to arrange state that the API does not expose, such as an expired link.
func (a *App) Exec(sql string, args ...any) {
	a.T.Helper()
	if _, err := a.Pool.Exec(context.Background(), sql, args...); err != nil {
		a.T.Fatal(err)
	}
}

func (a *App) Count(sql string, args ...any) (n int) {
	a.T.Helper()
	if err := a.Pool.QueryRow(context.Background(), sql, args...).Scan(&n); err != nil {
		a.T.Fatal(err)
	}
	return n
}

// Client is one browser with its own cookies.
type Client struct {
	app    *App
	http   *http.Client
	Origin string
	Email  string
	ID     string
}

func (a *App) Client(origin string) *Client {
	jar, _ := cookiejar.New(nil)
	return &Client{app: a, Origin: origin, http: &http.Client{Jar: jar, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

func (a *App) Guru() *Client   { return a.Client(a.Config.GuruOrigin) }
func (a *App) School() *Client { return a.Client(a.Config.SchoolOrigin) }

// On returns the same browser visiting another app.
func (c *Client) On(origin string) *Client {
	d := *c
	d.Origin = origin
	return &d
}

type Response struct {
	Status int
	Header http.Header
	Raw    []byte
	t      testing.TB
	call   string
}

// Do sends a request below /api/v1. body may be nil or any JSON value.
func (c *Client) Do(method, path string, body any) *Response {
	c.app.T.Helper()
	r, err := c.Try(method, path, body)
	if err != nil {
		c.app.T.Fatal(err)
	}
	return r
}

// Try is Do without failing the test, for use in other goroutines.
func (c *Client) Try(method, path string, body any) (*Response, error) {
	if body == nil {
		return c.send(method, path, "", nil)
	}
	b, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}
	return c.send(method, path, "application/json", bytes.NewReader(b))
}

func (c *Client) send(method, path, contentType string, body io.Reader) (*Response, error) {
	req, err := http.NewRequest(method, c.app.URL+"/api/v1"+path, body)
	if err != nil {
		return nil, err
	}
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	req.Header.Set("Origin", c.Origin)
	res, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(res.Body)
	return &Response{Status: res.StatusCode, Header: res.Header, Raw: raw, t: c.app.T, call: method + " " + path}, err
}

func (c *Client) Get(path string) *Response { c.app.T.Helper(); return c.Do("GET", path, nil) }
func (c *Client) Post(path string, body any) *Response {
	c.app.T.Helper()
	return c.Do("POST", path, body)
}

// OK fails unless the status is 2xx.
func (r *Response) OK() *Response {
	r.t.Helper()
	if r.Status < 200 || r.Status > 299 {
		r.t.Fatalf("%s: got %d %s", r.call, r.Status, r.Raw)
	}
	return r
}

// Fails checks the status and error code of a refusal.
func (r *Response) Fails(status int, code string) *Response {
	r.t.Helper()
	if r.Status != status || r.Str("error.code") != code {
		r.t.Fatalf("%s: got %d %s, want %d %s", r.call, r.Status, r.Raw, status, code)
	}
	return r
}

// At reads a value by dotted path, with numbers as array indexes. Missing values are nil.
func (r *Response) At(path string) any {
	var v any
	if json.Unmarshal(r.Raw, &v) != nil {
		return nil
	}
	if path == "" {
		return v
	}
	for _, key := range strings.Split(path, ".") {
		switch x := v.(type) {
		case map[string]any:
			v = x[key]
		case []any:
			i, err := strconv.Atoi(key)
			if err != nil || i >= len(x) {
				return nil
			}
			v = x[i]
		default:
			return nil
		}
	}
	return v
}

func (r *Response) Str(path string) string {
	if v := r.At(path); v != nil {
		return fmt.Sprint(v)
	}
	return ""
}

func (r *Response) Len(path string) int {
	v, _ := r.At(path).([]any)
	return len(v)
}

// Is compares the text form of a value.
func (r *Response) Is(path string, want any) *Response {
	r.t.Helper()
	if got := r.Str(path); got != fmt.Sprint(want) {
		r.t.Fatalf("%s: %s = %q, want %q in %s", r.call, path, got, fmt.Sprint(want), r.Raw)
	}
	return r
}

var linkPattern = regexp.MustCompile(`https?://\S+`)

// Link returns the single link in the only captured message to email.
func (a *App) Link(email string) *url.URL {
	a.T.Helper()
	var found []string
	for _, m := range a.Mail.Take() {
		if m.To == email {
			found = append(found, linkPattern.FindString(m.Text))
		}
	}
	if len(found) != 1 {
		a.T.Fatalf("expected one message to %s, got %d", email, len(found))
	}
	u, err := url.Parse(found[0])
	if err != nil {
		a.T.Fatal(err)
	}
	return u
}

func Token(u *url.URL) string { return strings.TrimPrefix(u.Fragment, "token=") }

// SignUp registers and verifies an account, and returns its signed-in browser.
func (a *App) SignUp(name, email string) *Client {
	a.T.Helper()
	c := a.Guru()
	c.Post("/auth/register", map[string]any{"name": name, "email": email, "password": Password}).OK()
	c.Post("/auth/verification", map[string]any{"token": Token(a.Link(email))}).OK()
	c.Email, c.ID = email, c.Get("/me").OK().Str("id")
	return c
}

// SchoolBody uses the current semester, because lessons only run inside the school's active one.
func SchoolBody(name, npsn string) map[string]any {
	now := time.Now().In(time.FixedZone("WIB", 7*3600))
	year, semester := now.Year(), 1
	if now.Month() < time.July {
		year, semester = year-1, 2
	}
	return map[string]any{"name": name, "npsn": npsn, "timezone": "Asia/Jakarta", "academicYear": year, "semester": semester, "consentVersion": "2.0"}
}

// PaidSchool signs up an admin whose school has an active simulated plan.
func (a *App) PaidSchool(name, email string) *Client {
	a.T.Helper()
	c := a.SignUp("Admin "+name, email)
	c.Post("/schools", SchoolBody(name, "")).OK()
	c.Post("/invoices/"+c.Post("/school/plan/invoices", nil).OK().Str("id")+"/simulated-payment", nil).OK()
	return c
}

// PaidGuru signs up a teacher with an active simulated Paket Guru.
func (a *App) PaidGuru(name, email string) *Client {
	a.T.Helper()
	c := a.SignUp(name, email)
	c.Post("/invoices/"+c.Post("/plan/invoices", nil).OK().Str("id")+"/simulated-payment", nil).OK()
	return c
}

// Join signs up a person and brings them into the admin's school through an invitation.
func (a *App) Join(admin *Client, name, email, role string) *Client {
	a.T.Helper()
	link := admin.Post("/school/invitations", map[string]any{"email": email, "role": role, "sendEmail": false, "currentPassword": Password}).OK().Str("link")
	_, token, _ := strings.Cut(link, "#undangan=")
	c := a.SignUp(name, email)
	c.Post("/invitations/claim", map[string]any{"token": token, "consentVersion": "2.0"}).OK()
	return c
}
