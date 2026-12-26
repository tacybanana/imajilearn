// Package accounts owns adult identities: registration, sign-in, Google linking, recovery and sessions.
package accounts

import (
	"context"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
	"github.com/tacybanana/imajilearn/apps/api/internal/secret"
)

const (
	sessionIdle     = 24 * time.Hour
	sessionLifetime = 7 * 24 * time.Hour
	linkLifetime    = time.Hour
	oauthLifetime   = 10 * time.Minute
)

type Account struct {
	ID       string `json:"id" format:"uuid"`
	Email    string `json:"email"`
	Name     string `json:"name"`
	Timezone string `json:"timezone" enum:"Asia/Jakarta,Asia/Makassar,Asia/Jayapura"`
}

type Service struct {
	pool   *pgxpool.Pool
	cfg    config.Config
	mail   mail.Sender
	api    huma.API
	google *googleClient
}

func New(cfg config.Config, pool *pgxpool.Pool, sender mail.Sender, api huma.API) *Service {
	return &Service{pool: pool, cfg: cfg, mail: sender, api: api, google: newGoogleClient(cfg)}
}

type ctxKey struct{}

// From returns the signed-in account. It is only valid behind Require.
func From(ctx context.Context) Account {
	a, _ := ctx.Value(ctxKey{}).(Account)
	return a
}

// Require rejects requests without a live adult session.
func (s *Service) Require(ctx huma.Context, next func(huma.Context)) {
	a, err := s.authenticate(ctx.Context(), readCookie(ctx, s.cookieName("session")))
	if err != nil {
		httpx.Reject(s.api, ctx, err)
		return
	}
	next(huma.WithValue(ctx, ctxKey{}, a))
}

// Change runs the writes of one account one after another, so limits, overlaps and versions cannot race.
func Change(ctx context.Context, pool *pgxpool.Pool, fn func(tx pgx.Tx, me Account) error) error {
	me := From(ctx)
	return pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `select 1 from accounts where id = $1 for no key update`, me.ID); err != nil {
			return err
		}
		return fn(tx, me)
	})
}

// Snapshot gives several reads one consistent view.
func Snapshot(ctx context.Context, pool *pgxpool.Pool, fn func(tx pgx.Tx, me Account) error) error {
	return pgx.BeginTxFunc(ctx, pool, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		return fn(tx, From(ctx))
	})
}

func readCookie(ctx huma.Context, name string) string {
	c, err := huma.ReadCookie(ctx, name)
	if err != nil {
		return ""
	}
	return c.Value
}

func (s *Service) authenticate(ctx context.Context, token string) (Account, error) {
	var a Account
	if token == "" {
		return a, httpx.ErrUnauthenticated
	}
	var stale bool
	hash := secret.Hash(token)
	err := s.pool.QueryRow(ctx, `
		select a.id, a.email, a.name, a.timezone, s.last_seen_at < now() - interval '5 minutes'
		from sessions s join accounts a on a.id = s.account_id
		where s.token_hash = $1 and s.expires_at > now() and s.last_seen_at > now() - $2::interval`,
		hash, sessionIdle).Scan(&a.ID, &a.Email, &a.Name, &a.Timezone, &stale)
	if errors.Is(err, pgx.ErrNoRows) {
		return a, httpx.ErrUnauthenticated
	}
	if err != nil {
		return a, err
	}
	if stale {
		_, err = s.pool.Exec(ctx, `update sessions set last_seen_at = now() where token_hash = $1`, hash)
	}
	return a, err
}

func (s *Service) startSession(ctx context.Context, q db.Q, accountID string) (http.Cookie, error) {
	token := secret.New()
	_, err := q.Exec(ctx, `insert into sessions (token_hash, account_id, expires_at) values ($1, $2, now() + $3::interval)`,
		secret.Hash(token), accountID, sessionLifetime)
	return s.cookie("session", token, sessionLifetime), err
}

func (s *Service) endSession(ctx context.Context, token string) error {
	_, err := s.pool.Exec(ctx, `delete from sessions where token_hash = $1`, secret.Hash(token))
	return err
}

func (s *Service) cookieName(name string) string { return CookieName(s.cfg, name) }

// CookieName adds the __Host- prefix on HTTPS, which browsers only accept without a Domain attribute.
func CookieName(cfg config.Config, name string) string {
	if cfg.Secure() {
		return "__Host-" + name
	}
	return name
}

func (s *Service) cookie(name, value string, ttl time.Duration) http.Cookie {
	return Cookie(s.cfg, name, value, ttl)
}

// Cookie builds a host-only cookie. A zero ttl deletes it.
func Cookie(cfg config.Config, name, value string, ttl time.Duration) http.Cookie {
	c := http.Cookie{Name: CookieName(cfg, name), Value: value, Path: "/", HttpOnly: true, Secure: cfg.Secure(), SameSite: http.SameSiteLaxMode, MaxAge: int(ttl.Seconds())}
	if ttl == 0 {
		c.MaxAge = -1
	}
	return c
}

func normalizeEmail(email string) string { return strings.ToLower(strings.TrimSpace(email)) }

// leaves finds an empty or dotted step before the query. Browsers resolve such steps, and what is left can name another site.
var leaves = regexp.MustCompile(`(?i)^[^?#]*/(/|(\.|%2e){1,2}([/?#]|$))`)

// safeReturn keeps post-login navigation inside the app that started it.
func safeReturn(path, fallback string) string {
	if len(path) > 500 || !strings.HasPrefix(path, "/") || strings.ContainsAny(path, "\\\r\n\t") || leaves.MatchString(path) {
		return fallback
	}
	return path
}

// Sweep removes rows that can no longer be used.
func (s *Service) Sweep(ctx context.Context) error {
	for _, sql := range []string{
		`delete from sessions where expires_at < now() or last_seen_at < now() - interval '24 hours'`,
		`delete from student_sessions where expires_at < now() or last_seen_at < now() - interval '7 days'`,
		`delete from registrations where expires_at < now()`,
		`delete from password_resets where expires_at < now()`,
		`delete from oauth_states where expires_at < now()`,
		`delete from google_links where expires_at < now()`,
		`delete from rate_limits where window_ends < now()`,
	} {
		if _, err := s.pool.Exec(ctx, sql); err != nil {
			return err
		}
	}
	return nil
}
