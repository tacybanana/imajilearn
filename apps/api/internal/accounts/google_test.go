package accounts_test

import (
	"crypto/rand"
	"crypto/rsa"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/go-jose/go-jose/v4"
	"github.com/go-jose/go-jose/v4/jwt"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
	"github.com/tacybanana/imajilearn/apps/api/internal/config"
)

var errTest = errors.New("simulated failure")

// fakeGoogle is a minimal OpenID provider that signs whatever profile the test sets.
type fakeGoogle struct {
	*httptest.Server
	key     *rsa.PrivateKey
	nonce   string
	profile map[string]any
}

func newFakeGoogle(t *testing.T) *fakeGoogle {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	g := &fakeGoogle{key: key}
	mux := http.NewServeMux()
	reply := func(w http.ResponseWriter, v any) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(v)
	}
	mux.HandleFunc("/.well-known/openid-configuration", func(w http.ResponseWriter, _ *http.Request) {
		reply(w, map[string]any{"issuer": g.URL, "authorization_endpoint": g.URL + "/auth", "token_endpoint": g.URL + "/token", "jwks_uri": g.URL + "/keys", "id_token_signing_alg_values_supported": []string{"RS256"}})
	})
	mux.HandleFunc("/keys", func(w http.ResponseWriter, _ *http.Request) {
		reply(w, jose.JSONWebKeySet{Keys: []jose.JSONWebKey{{Key: key.Public(), KeyID: "k", Algorithm: "RS256", Use: "sig"}}})
	})
	mux.HandleFunc("/token", func(w http.ResponseWriter, r *http.Request) {
		if r.FormValue("code_verifier") == "" {
			http.Error(w, "missing verifier", http.StatusBadRequest)
			return
		}
		signer, _ := jose.NewSigner(jose.SigningKey{Algorithm: jose.RS256, Key: key}, (&jose.SignerOptions{}).WithHeader("kid", "k"))
		claims := map[string]any{"iss": g.URL, "aud": "client", "exp": time.Now().Add(time.Hour).Unix(), "iat": time.Now().Unix(), "nonce": g.nonce}
		for k, v := range g.profile {
			claims[k] = v
		}
		token, _ := jwt.Signed(signer).Claims(claims).Serialize()
		reply(w, map[string]any{"access_token": "x", "token_type": "Bearer", "id_token": token})
	})
	g.Server = httptest.NewServer(mux)
	t.Cleanup(g.Close)
	return g
}

func (g *fakeGoogle) configure(c *config.Config) {
	c.GoogleIssuer, c.GoogleClientID, c.GoogleClientSecret = g.URL, "client", "secret"
}

// signIn follows the browser round trip and returns the final redirect.
func (g *fakeGoogle) signIn(t *testing.T, c *apitest.Client, surface, returnTo string) string {
	t.Helper()
	return g.follow(t, c, "surface="+surface+"&returnTo="+url.QueryEscape(returnTo))
}

func (g *fakeGoogle) follow(t *testing.T, c *apitest.Client, query string) string {
	t.Helper()
	return g.answer(t, c, c.Get("/auth/google/start?"+query).Header.Get("Location"))
}

// answer plays Google's consent page and returns where the callback leads.
func (g *fakeGoogle) answer(t *testing.T, c *apitest.Client, consent string) string {
	t.Helper()
	u, err := url.Parse(consent)
	if err != nil || !strings.HasPrefix(u.String(), g.URL+"/auth") {
		t.Fatalf("start redirected to %q", consent)
	}
	g.nonce = u.Query().Get("nonce")
	redirect, _ := url.Parse(u.Query().Get("redirect_uri"))
	path := strings.TrimPrefix(strings.TrimPrefix(redirect.Path, "/app"), "/api/v1")
	return c.Get(path + "?code=x&state=" + u.Query().Get("state")).Header.Get("Location")
}

func TestGoogleCreatesAnAccountAndKeepsItBySub(t *testing.T) {
	t.Parallel()
	g := newFakeGoogle(t)
	app := apitest.New(t, g.configure)
	g.profile = map[string]any{"sub": "g-1", "email": "Guru@Example.test", "email_verified": true, "name": "Guru Satu"}
	c := app.School()
	if got := g.signIn(t, c, "school", invite); got != app.Config.SchoolOrigin+invite {
		t.Fatalf("returned to %q", got)
	}
	id := c.Get("/me").OK().Is("email", "guru@example.test").Is("hasPassword", false).Is("googleLinked", true).Str("id")
	c.Do("DELETE", "/me/google", nil).Fails(409, "PASSWORD_REQUIRED")

	g.profile["email"] = "alamat-baru@example.test"
	again := app.Guru()
	if got := g.signIn(t, again, "pwa", ""); got != app.Config.PWAOrigin+"/app/beranda" {
		t.Fatalf("returned to %q", got)
	}
	again.Get("/me").OK().Is("id", id)
}

func TestGoogleLinkingNeedsThePassword(t *testing.T) {
	t.Parallel()
	g := newFakeGoogle(t)
	app := apitest.New(t, g.configure)
	id := app.SignUp("Sari", "sari@example.test").ID
	g.profile = map[string]any{"sub": "g-2", "email": "sari@example.test", "email_verified": true, "name": "Sari"}
	c := app.Guru()
	if got := g.signIn(t, c, "guru", invite); got != app.Config.GuruOrigin+"/masuk/hubungkan" {
		t.Fatalf("returned to %q", got)
	}
	c.Get("/me").Fails(401, "UNAUTHENTICATED")
	c.Get("/auth/google/link").OK().Is("email", "sari@example.test").Is("hasPassword", true)
	c.Post("/auth/google/link", body{"password": "salah"}).Fails(401, "INVALID_CREDENTIALS")
	app.Guru().Post("/auth/google/link", body{"password": apitest.Password}).Fails(410, "LINK_EXPIRED")
	c.Post("/auth/google/link", body{"password": apitest.Password}).OK().Is("returnTo", invite)
	c.Get("/me").OK().Is("id", id).Is("googleLinked", true)
	stranger := app.Guru()
	g.signIn(t, stranger, "guru", "")
	stranger.Get("/me").OK().Is("id", id)
	c.Do("DELETE", "/me/google", nil).OK()
	c.Get("/me").OK().Is("googleLinked", false)
	stranger.Get("/me").Fails(401, "UNAUTHENTICATED")
}

func TestConnectingGoogleStaysOnTheSignedInAccount(t *testing.T) {
	t.Parallel()
	g := newFakeGoogle(t)
	app := apitest.New(t, g.configure)
	c := app.SignUp("Sari", "sari@example.test")
	g.profile = map[string]any{"sub": "g-9", "email": "alamat-lain@example.test", "email_verified": true}
	connect := body{"currentPassword": apitest.Password, "surface": "guru", "returnTo": "/akun"}
	c.Post("/me/google", body{"currentPassword": "salah", "surface": "guru", "returnTo": "/akun"}).Fails(422, "VALIDATION_FAILED")
	// The old way in only needed an open session. Now it is an ordinary sign-in.
	c.Get("/auth/google/start?surface=guru&connect=true&returnTo=/akun")
	if n := app.Count(`select count(*) from oauth_states where account_id is not null`); n != 0 {
		t.Fatal("a session alone started a connection")
	}
	if got := g.answer(t, c, c.Post("/me/google", connect).OK().Str("location")); got != app.Config.GuruOrigin+"/akun" {
		t.Fatalf("returned to %q", got)
	}
	c.Get("/me").OK().Is("id", c.ID).Is("googleLinked", true)

	other := app.SignUp("Lain", "lain@example.test")
	if got := g.answer(t, other, other.Post("/me/google", connect).OK().Str("location")); got != app.Config.GuruOrigin+"/akun?galat=google-dipakai" {
		t.Fatalf("a used Google account returned to %q", got)
	}
	other.Get("/me").OK().Is("googleLinked", false)
	app.Guru().Post("/me/google", connect).Fails(401, "UNAUTHENTICATED")
}

func TestPasswordResetDisconnectsGoogle(t *testing.T) {
	t.Parallel()
	g := newFakeGoogle(t)
	app := apitest.New(t, g.configure)
	reset := func(email string) *apitest.Client {
		c := app.Guru()
		c.Post("/auth/password/forgot", body{"email": email}).OK()
		c.Post("/auth/password/reset", body{"token": apitest.Token(app.Link(email)), "password": "kata-sandi-baru"}).OK()
		return c
	}
	c := app.SignUp("Sari", "sari@example.test")
	g.profile = map[string]any{"sub": "g-9", "email": "penyusup@example.test", "email_verified": true}
	connect := body{"currentPassword": apitest.Password, "surface": "guru", "returnTo": "/akun"}
	g.answer(t, c, c.Post("/me/google", connect).OK().Str("location"))
	pending := c.Post("/me/google", connect).OK().Str("location")
	reset("sari@example.test").Get("/me").OK().Is("googleLinked", false)
	if got := g.answer(t, c, pending); got != app.Config.GuruOrigin+"/masuk?galat=google" {
		t.Fatalf("a connection started before the reset led to %q", got)
	}

	// Someone who only has Google keeps it when they add a password.
	g.profile = map[string]any{"sub": "g-10", "email": "guru@example.test", "email_verified": true, "name": "Guru"}
	g.signIn(t, app.Guru(), "guru", "")
	reset("guru@example.test").Get("/me").OK().Is("googleLinked", true).Is("hasPassword", true)
}

func TestGoogleRejectsBadResponses(t *testing.T) {
	t.Parallel()
	g := newFakeGoogle(t)
	app := apitest.New(t, g.configure)
	failed := app.Config.GuruOrigin + "/masuk?galat=google"

	g.profile = map[string]any{"sub": "g-3", "email": "a@example.test", "email_verified": false}
	if got := g.signIn(t, app.Guru(), "guru", ""); got != failed {
		t.Errorf("unverified email: %q", got)
	}
	g.profile = map[string]any{"sub": "g-3", "email": "a@example.test", "email_verified": true, "nonce": "lain"}
	if got := g.signIn(t, app.Guru(), "guru", ""); got != failed {
		t.Errorf("wrong nonce: %q", got)
	}
	g.profile = map[string]any{"sub": "g-3", "email": "a@example.test", "email_verified": true}
	start, _ := url.Parse(app.Guru().Get("/auth/google/start").Header.Get("Location"))
	if got := app.Guru().Get("/auth/google/callback?code=x&state=" + start.Query().Get("state")).Header.Get("Location"); got != failed {
		t.Errorf("state from another browser: %q", got)
	}
	if n := app.Count(`select count(*) from accounts`); n != 0 {
		t.Fatalf("%d accounts were created", n)
	}
}
