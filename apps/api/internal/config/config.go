// Package config reads and validates the process environment once at start-up.
package config

import (
	"errors"
	"fmt"
	"net/url"
	"os"
	"slices"
	"strings"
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
}

// Load reports every invalid variable together so a deploy needs one correction round.
func Load(get func(string) string) (Config, error) {
	r := reader{get: get}
	c := Config{
		Production:  r.oneOf("APP_ENV", "development", "development", "production") == "production",
		Addr:        r.or("API_ADDR", "127.0.0.1:8080"),
		TrustProxy:  r.oneOf("TRUST_PROXY", "false", "true", "false") == "true",
		DatabaseURL: r.required("DATABASE_URL"),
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
	return c, errors.Join(r.errs...)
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
