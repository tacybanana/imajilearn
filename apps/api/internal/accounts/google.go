package accounts

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"sync"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"github.com/jackc/pgx/v5"
	"golang.org/x/oauth2"

	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/secret"
)

var errState = errors.New("oauth state does not belong to this browser")

type googleClient struct {
	issuer, id, secret string
	http               *http.Client

	mu       sync.Mutex
	provider *oidc.Provider
}

func newGoogleClient(cfg config.Config) *googleClient {
	return &googleClient{issuer: cfg.GoogleIssuer, id: cfg.GoogleClientID, secret: cfg.GoogleClientSecret, http: &http.Client{Timeout: 10 * time.Second}}
}

// discover loads the provider on first use, so the API starts without reaching Google. Failures are retried.
func (g *googleClient) discover(ctx context.Context) (*oidc.Provider, error) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.provider != nil {
		return g.provider, nil
	}
	// The provider keeps this context for key refreshes, so it must outlive the request.
	p, err := oidc.NewProvider(oidc.ClientContext(context.WithoutCancel(ctx), g.http), g.issuer)
	if err != nil {
		return nil, err
	}
	g.provider = p
	return p, nil
}

func (g *googleClient) oauth(p *oidc.Provider, redirect string) *oauth2.Config {
	return &oauth2.Config{ClientID: g.id, ClientSecret: g.secret, Endpoint: p.Endpoint(), RedirectURL: redirect, Scopes: []string{oidc.ScopeOpenID, "email", "profile"}}
}

// callbackURL keeps the three redirect URIs already registered with Google.
func (s *Service) callbackURL(surface string) string {
	switch surface {
	case SurfaceSchool:
		return s.cfg.SchoolOrigin + httpx.Prefix + "/auth/google/school/callback"
	case SurfacePWA:
		return s.cfg.PWAOrigin + "/app" + httpx.Prefix + "/auth/google/pwa/callback"
	default:
		return s.cfg.GuruOrigin + httpx.Prefix + "/auth/google/callback"
	}
}

// googleStart returns the consent URL and the state that must come back in the same browser.
func (s *Service) googleStart(ctx context.Context, surface, returnTo string, accountID *string) (string, string, error) {
	if s.google.id == "" {
		return "", "", errors.New("google sign-in is not configured")
	}
	p, err := s.google.discover(ctx)
	if err != nil {
		return "", "", err
	}
	state, nonce, verifier := secret.New(), secret.New(), oauth2.GenerateVerifier()
	_, err = s.pool.Exec(ctx, `insert into oauth_states (state_hash, surface, nonce, verifier, return_to, account_id, expires_at) values ($1, $2, $3, $4, $5, $6, now() + $7::interval)`,
		secret.Hash(state), surface, nonce, verifier, returnTo, accountID, oauthLifetime)
	if err != nil {
		return "", "", err
	}
	return s.google.oauth(p, s.callbackURL(surface)).AuthCodeURL(state, oidc.Nonce(nonce), oauth2.S256ChallengeOption(verifier), oauth2.SetAuthURLParam("prompt", "select_account")), state, nil
}

type googleProfile struct {
	Sub      string `json:"sub"`
	Email    string `json:"email"`
	Verified bool   `json:"email_verified"`
	Name     string `json:"name"`
}

func (s *Service) googleProfile(ctx context.Context, surface, state, code string) (p googleProfile, returnTo string, accountID *string, err error) {
	var nonce, verifier string
	err = s.pool.QueryRow(ctx, `delete from oauth_states where state_hash = $1 and surface = $2 and expires_at > now() returning nonce, verifier, return_to, account_id`,
		secret.Hash(state), surface).Scan(&nonce, &verifier, &returnTo, &accountID)
	if err != nil {
		return p, "", nil, err
	}
	provider, err := s.google.discover(ctx)
	if err != nil {
		return p, returnTo, accountID, err
	}
	ctx = oidc.ClientContext(ctx, s.google.http)
	token, err := s.google.oauth(provider, s.callbackURL(surface)).Exchange(ctx, code, oauth2.VerifierOption(verifier))
	if err != nil {
		return p, returnTo, accountID, err
	}
	raw, _ := token.Extra("id_token").(string)
	id, err := provider.Verifier(&oidc.Config{ClientID: s.google.id}).Verify(ctx, raw)
	if err != nil {
		return p, returnTo, accountID, err
	}
	if id.Nonce != nonce {
		return p, returnTo, accountID, errors.New("google nonce mismatch")
	}
	if err := id.Claims(&p); err != nil {
		return p, returnTo, accountID, err
	}
	if p.Sub == "" || p.Email == "" || !p.Verified {
		return p, returnTo, accountID, errors.New("google email is not verified")
	}
	p.Email = normalizeEmail(p.Email)
	if p.Name == "" {
		p.Name = p.Email
	}
	return p, returnTo, accountID, nil
}

// connectGoogle attaches a profile to the signed-in account that started the flow.
func (s *Service) connectGoogle(ctx context.Context, accountID, sub string) error {
	_, err := s.pool.Exec(ctx, `insert into google_identities (sub, account_id) values ($1, $2)`, sub, accountID)
	return err
}

// googleAccount resolves a Google profile. A non-empty link token means ownership of the existing account must be proven first.
func (s *Service) googleAccount(ctx context.Context, p googleProfile, returnTo string) (accountID, link string, err error) {
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		err := tx.QueryRow(ctx, `select account_id from google_identities where sub = $1`, p.Sub).Scan(&accountID)
		if err == nil || !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		var existing string
		err = tx.QueryRow(ctx, `select id from accounts where email = $1`, p.Email).Scan(&existing)
		if errors.Is(err, pgx.ErrNoRows) {
			if err := tx.QueryRow(ctx, `insert into accounts (email, name) values ($1, $2) returning id`, p.Email, truncate(p.Name, 100)).Scan(&accountID); err != nil {
				return err
			}
			_, err = tx.Exec(ctx, `insert into google_identities (sub, account_id) values ($1, $2)`, p.Sub, accountID)
			return err
		}
		if err != nil {
			return err
		}
		link = secret.New()
		_, err = tx.Exec(ctx, `insert into google_links (token_hash, sub, account_id, return_to, expires_at) values ($1, $2, $3, $4, now() + $5::interval)`,
			secret.Hash(link), p.Sub, existing, returnTo, oauthLifetime)
		return err
	})
	if db.IsUnique(err, "accounts_email_key") || db.IsUnique(err, "google_identities_pkey") {
		// Two callbacks for the same person raced. The winner's rows are visible now.
		return s.googleAccount(ctx, p, returnTo)
	}
	return accountID, link, err
}

type pendingLink struct {
	Email       string `json:"email"`
	HasPassword bool   `json:"hasPassword"`
}

func (s *Service) pendingLink(ctx context.Context, token string) (p pendingLink, err error) {
	err = s.pool.QueryRow(ctx, `
		select a.email, a.password_hash is not null from google_links l join accounts a on a.id = l.account_id
		where l.token_hash = $1 and l.expires_at > now()`, secret.Hash(token)).Scan(&p.Email, &p.HasPassword)
	if errors.Is(err, pgx.ErrNoRows) {
		err = errLinkInvalid
	}
	return p, err
}

func (s *Service) confirmLink(ctx context.Context, token, password string) (session http.Cookie, returnTo string, err error) {
	pending, err := s.pendingLink(ctx, token)
	if err != nil {
		return session, "", err
	}
	p, err := s.login(ctx, pending.Email, password)
	if err != nil {
		return session, "", err
	}
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if err := p.hold(ctx, tx); err != nil {
			return err
		}
		var sub string
		err := tx.QueryRow(ctx, `delete from google_links where token_hash = $1 and account_id = $2 and expires_at > now() returning sub, return_to`,
			secret.Hash(token), p.accountID).Scan(&sub, &returnTo)
		if errors.Is(err, pgx.ErrNoRows) {
			return errLinkInvalid
		}
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `insert into google_identities (sub, account_id) values ($1, $2)`, sub, p.accountID)
		if db.IsUnique(err, "google_identities_account_id_key") || db.IsUnique(err, "google_identities_pkey") {
			return httpx.Fail(http.StatusConflict, "GOOGLE_ALREADY_LINKED", "Akun ini sudah terhubung dengan akun Google lain.")
		}
		if err == nil {
			session, err = s.startSession(ctx, tx, p.accountID)
		}
		return err
	})
	return session, returnTo, err
}

// unlinkGoogle also ends every other session, because the Google account may belong to someone who should no longer be signed in.
func (s *Service) unlinkGoogle(ctx context.Context, id, session string) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `
			delete from google_identities g using accounts a
			where g.account_id = a.id and a.id = $1 and a.password_hash is not null`, id)
		if err == nil && tag.RowsAffected() == 0 {
			return httpx.Fail(http.StatusConflict, "PASSWORD_REQUIRED", "Buat kata sandi sebelum melepas Google.")
		}
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `delete from oauth_states where account_id = $1`, id); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `delete from google_links where account_id = $1`, id); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `delete from sessions where account_id = $1 and token_hash <> $2`, id, secret.Hash(session))
		return err
	})
}

func (s *Service) googleFailure(ctx context.Context, surface, reason string, err error) string {
	if err != nil {
		slog.Warn("google sign-in failed", "requestId", httpx.RequestID(ctx), "surface", surface, "error", err)
	}
	return s.origin(surface) + "/masuk?galat=" + url.QueryEscape(reason)
}

func truncate(v string, n int) string {
	if r := []rune(v); len(r) > n {
		return string(r[:n])
	}
	return v
}
