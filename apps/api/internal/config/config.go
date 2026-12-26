// Package config reads and validates the process environment once at start-up.
package config

import (
	"errors"
	"fmt"
	"net/url"
	"os"
	"slices"
	"strings"

	"github.com/google/uuid"
)

type Config struct {
	Production  bool
	Addr        string
	TrustProxy  bool
	DatabaseURL string

	SiteOrigin   string
	GuruOrigin   string
	SchoolOrigin string
	PWAOrigin    string

	GoogleIssuer       string
	GoogleClientID     string
	GoogleClientSecret string

	// SimulatePayments lets an account mark its own invoice as paid. Such invoices never count as income.
	SimulatePayments bool

	// MailDir receives messages when ResendKey is empty.
	MailDir   string
	ResendKey string
	MailFrom  string

	// StudentPINSecret keys the stored PINs, which are far too short to stay safe without it. Changing it voids every PIN.
	StudentPINSecret string

	// PlatformAdmins are the account IDs that may open the Super Admin console.
	PlatformAdmins []string

	AI AI
}

// AI names the services that write and draw. Mode is off, fixture or live.
type AI struct {
	Mode string
	// Text holds the endpoints per feature, best first. The empty key serves every feature without its own.
	Text              map[string][]TextService
	KieKey            string
	CloudflareAccount string
	CloudflareToken   string
	ReviewKey         string
	ReviewModel       string
}

type TextService struct {
	BaseURL    string
	Key        string
	Model      string
	Responses  bool
	TokenField string
	Effort     string
}

// aiFeatures may each use a text service of their own.
var aiFeatures = []string{"reading", "slides", "visual", "song", "lesson_plan", "worksheet", "exam"}

// Load reports every invalid variable together so a deploy needs one correction round.
func Load(get func(string) string) (Config, error) {
	r := reader{get: get}
	c := Config{
		Production:  r.oneOf("APP_ENV", "development", "development", "production") == "production",
		Addr:        r.or("API_ADDR", "127.0.0.1:8080"),
		TrustProxy:  r.oneOf("TRUST_PROXY", "false", "true", "false") == "true",
		DatabaseURL: r.required("DATABASE_URL"),
	}
	if c.Production && r.or("TRUST_PROXY", "") == "" {
		// Behind a proxy, false would make every visitor share one address and one set of limits.
		r.fail("TRUST_PROXY", "isi true bila ada reverse proxy yang menulis X-Forwarded-For, atau false bila tidak ada")
	}
	c.SiteOrigin = r.origin("SITE_ORIGIN", "http://localhost:3100", c.Production)
	c.GuruOrigin = r.origin("GURU_ORIGIN", "http://localhost:3101", c.Production)
	c.SchoolOrigin = r.origin("SCHOOL_ORIGIN", "http://localhost:3102", c.Production)
	c.PWAOrigin = r.origin("PWA_ORIGIN", "http://localhost:3103", c.Production)

	c.GoogleIssuer = r.or("GOOGLE_ISSUER", "https://accounts.google.com")
	c.GoogleClientID = r.or("GOOGLE_CLIENT_ID", "")
	c.GoogleClientSecret = r.or("GOOGLE_CLIENT_SECRET", "")
	if (c.GoogleClientID == "") != (c.GoogleClientSecret == "") {
		r.fail("GOOGLE_CLIENT_SECRET", "isi bersama GOOGLE_CLIENT_ID atau kosongkan keduanya")
	}
	if c.Production && c.GoogleIssuer != "https://accounts.google.com" {
		r.fail("GOOGLE_ISSUER", "hanya boleh diganti saat pengujian")
	}

	c.SimulatePayments = r.oneOf("PAYMENTS", "closed", "closed", "simulation") == "simulation"
	if c.Production && c.SimulatePayments {
		r.fail("PAYMENTS", "simulasi tidak boleh aktif di produksi")
	}

	c.MailDir = r.or("MAIL_DIR", "../../.local/mail")
	c.ResendKey = r.or("RESEND_API_KEY", "")
	c.MailFrom = r.or("MAIL_FROM", "")
	if c.Production && c.ResendKey == "" {
		r.fail("RESEND_API_KEY", "wajib diisi di produksi")
	}
	if c.ResendKey != "" && c.MailFrom == "" {
		r.fail("MAIL_FROM", "wajib diisi bersama RESEND_API_KEY")
	}
	c.StudentPINSecret = r.or("STUDENT_PIN_SECRET", "")
	if c.StudentPINSecret == "" && !c.Production {
		c.StudentPINSecret = "only-for-development"
	} else if len(c.StudentPINSecret) < 32 {
		r.fail("STUDENT_PIN_SECRET", "isi paling sedikit 32 karakter acak")
	}
	for _, id := range strings.FieldsFunc(r.or("PLATFORM_ADMIN_IDS", ""), func(c rune) bool { return c == ',' || c == ' ' }) {
		parsed, err := uuid.Parse(id)
		if err != nil {
			r.fail("PLATFORM_ADMIN_IDS", "isi ID akun, dipisahkan koma")
			continue
		}
		c.PlatformAdmins = append(c.PlatformAdmins, parsed.String())
	}
	if len(c.PlatformAdmins) > 1 {
		// The console belongs to the owner of the platform alone.
		r.fail("PLATFORM_ADMIN_IDS", "isi satu ID akun saja")
	}
	c.AI = r.ai(c.Production)
	return c, errors.Join(r.errs...)
}

func (r *reader) ai(production bool) AI {
	a := AI{Mode: r.oneOf("AI", "off", "off", "fixture", "live"), Text: map[string][]TextService{}}
	if production && a.Mode == "fixture" {
		r.fail("AI", "contoh jawaban tidak boleh aktif di produksi")
	}
	if a.Mode != "live" {
		return a
	}
	main, ok := r.textService("AI_TEXT_")
	if !ok {
		r.fail("AI_TEXT_BASE_URL", "wajib diisi bersama AI_TEXT_API_KEY dan AI_TEXT_MODEL saat AI=live")
	}
	fallback, spare := r.textService("AI_TEXT_FALLBACK_")
	with := func(s TextService) []TextService {
		if spare {
			return []TextService{s, fallback}
		}
		return []TextService{s}
	}
	a.Text[""] = with(main)
	for _, feature := range aiFeatures {
		if own, ok := r.textService("AI_" + strings.ToUpper(feature) + "_"); ok {
			a.Text[feature] = with(own)
		}
	}
	a.KieKey = r.or("KIE_API_KEY", "")
	a.CloudflareAccount, a.CloudflareToken = r.or("CLOUDFLARE_ACCOUNT_ID", ""), r.or("CLOUDFLARE_API_TOKEN", "")
	if (a.CloudflareAccount == "") != (a.CloudflareToken == "") {
		r.fail("CLOUDFLARE_API_TOKEN", "isi bersama CLOUDFLARE_ACCOUNT_ID atau kosongkan keduanya")
	}
	a.ReviewKey, a.ReviewModel = r.or("AI_REVIEW_API_KEY", ""), r.or("AI_REVIEW_MODEL", "")
	if (a.ReviewKey == "") != (a.ReviewModel == "") {
		r.fail("AI_REVIEW_MODEL", "isi bersama AI_REVIEW_API_KEY atau kosongkan keduanya")
	}
	return a
}

// textService reads one service. It reports false when nothing is set, and complains when only part of it is.
func (r *reader) textService(prefix string) (TextService, bool) {
	s := TextService{BaseURL: r.or(prefix+"BASE_URL", ""), Key: r.or(prefix+"API_KEY", ""), Model: r.or(prefix+"MODEL", "")}
	if s.BaseURL == "" && s.Key == "" && s.Model == "" {
		return s, false
	}
	u, err := url.Parse(s.BaseURL)
	if err != nil || u.Host == "" || u.User != nil || u.RawQuery != "" || (u.Scheme != "https" && u.Hostname() != "127.0.0.1" && u.Hostname() != "localhost") {
		r.fail(prefix+"BASE_URL", "harus alamat HTTPS tanpa kredensial")
	}
	if s.Key == "" || s.Model == "" {
		r.fail(prefix+"MODEL", "isi bersama "+prefix+"API_KEY")
	}
	s.BaseURL = strings.TrimSuffix(s.BaseURL, "/") + "/"
	s.Responses = r.oneOf(prefix+"PROTOCOL", "chat", "chat", "responses") == "responses"
	s.TokenField = r.oneOf(prefix+"TOKEN_FIELD", "max_completion_tokens", "max_completion_tokens", "max_tokens")
	s.Effort = r.oneOf(prefix+"EFFORT", "", "", "none", "minimal", "low", "medium", "high")
	return s, true
}

func FromEnv() (Config, error) { return Load(os.Getenv) }

// Contract is a configuration good enough to describe the API without starting it.
func Contract() Config {
	c, _ := Load(func(string) string { return "" })
	return c
}

// Origins lists the browser origins allowed to send state-changing requests.
func (c Config) Origins() []string {
	return []string{c.SiteOrigin, c.GuruOrigin, c.SchoolOrigin, c.PWAOrigin}
}

// Secure reports whether browsers reach the apps over HTTPS.
func (c Config) Secure() bool { return strings.HasPrefix(c.GuruOrigin, "https://") }

type reader struct {
	get  func(string) string
	errs []error
}

func (r *reader) fail(key, reason string) {
	r.errs = append(r.errs, fmt.Errorf("%s: %s", key, reason))
}

func (r *reader) or(key, fallback string) string {
	if v := strings.TrimSpace(r.get(key)); v != "" {
		return v
	}
	return fallback
}

func (r *reader) required(key string) string {
	v := r.or(key, "")
	if v == "" {
		r.fail(key, "wajib diisi")
	}
	return v
}

func (r *reader) oneOf(key, fallback string, allowed ...string) string {
	v := r.or(key, fallback)
	if slices.Contains(allowed, v) {
		return v
	}
	r.fail(key, "harus salah satu dari "+strings.Join(allowed, ", "))
	return fallback
}

func (r *reader) origin(key, fallback string, production bool) string {
	v := r.or(key, "")
	if v == "" {
		if production {
			r.fail(key, "wajib diisi di produksi")
		}
		return fallback
	}
	u, err := url.Parse(v)
	if err != nil || u.Host == "" || (u.Scheme != "http" && u.Scheme != "https") || v != u.Scheme+"://"+u.Host {
		r.fail(key, "harus berupa origin tanpa path, misalnya https://contoh.id")
		return fallback
	}
	if production && u.Scheme != "https" {
		r.fail(key, "harus HTTPS di produksi")
	}
	return v
}
