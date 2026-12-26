package accounts

import (
	"context"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

const (
	SurfaceGuru   = "guru"
	SurfaceSchool = "school"
	SurfacePWA    = "pwa"
)

// Surface tells which app sent the request, so emailed links open the same one.
func (s *Service) surface(ctx context.Context) string {
	switch httpx.ClientFrom(ctx).Origin {
	case s.cfg.SchoolOrigin:
		return SurfaceSchool
	case s.cfg.PWAOrigin:
		return SurfacePWA
	default:
		return SurfaceGuru
	}
}

// origin includes the PWA base path because every PWA page lives below it.
func (s *Service) origin(surface string) string {
	switch surface {
	case SurfaceSchool:
		return s.cfg.SchoolOrigin
	case SurfacePWA:
		return s.cfg.PWAOrigin + "/app"
	default:
		return s.cfg.GuruOrigin
	}
}

const home = "/beranda"

type signedIn struct {
	ReturnTo string `json:"returnTo" doc:"Path tujuan setelah masuk"`
}

type signedInOutput struct {
	SetCookie []http.Cookie `header:"Set-Cookie"`
	Body      signedIn
}

func (s *Service) signIn(ctx context.Context, accountID, returnTo string, clear ...string) (*signedInOutput, error) {
	c, err := s.startSession(ctx, s.pool, accountID)
	if err != nil {
		return nil, err
	}
	out := &signedInOutput{SetCookie: []http.Cookie{c}, Body: signedIn{ReturnTo: returnTo}}
	for _, name := range clear {
		out.SetCookie = append(out.SetCookie, s.cookie(name, "", 0))
	}
	return out, nil
}

type redirect struct {
	Status    int
	Location  string        `header:"Location"`
	SetCookie []http.Cookie `header:"Set-Cookie"`
}

func to(location string, cookies ...http.Cookie) *redirect {
	return &redirect{Status: http.StatusSeeOther, Location: location, SetCookie: cookies}
}

type message struct {
	Status string `json:"status" enum:"ok"`
}

var okBody = message{Status: "ok"}

type cookieOutput struct {
	SetCookie []http.Cookie `header:"Set-Cookie"`
	Body      message
}

// ClearCache makes the browser forget private files, which it may otherwise show for a day after someone signed out.
const ClearCache = `"cache"`

type SignedOut struct {
	SetCookie []http.Cookie `header:"Set-Cookie"`
	Clear     string        `header:"Clear-Site-Data"`
	Body      message
}

type me struct {
	Account
	HasPassword  bool   `json:"hasPassword"`
	GoogleLinked bool   `json:"googleLinked"`
	School       string `json:"school" doc:"Catatan guru, bukan keanggotaan sekolah"`
	Grade        int    `json:"grade" minimum:"0" maximum:"6" doc:"0 berarti belum dipilih"`
}

// SessionCookie is exported because Huma skips embedded structs with unexported names.
type SessionCookie struct {
	Host  string `cookie:"__Host-session"`
	Plain string `cookie:"session"`
}

func validName(name string) (string, error) {
	name = strings.Join(strings.Fields(name), " ")
	if name == "" {
		return "", httpx.FailField("name", "Isi nama lengkap.")
	}
	return name, nil
}

func (s *Service) Register() {
	s.registerCredentials()
	s.registerGoogle()
	s.registerProfile()
}

func (s *Service) registerCredentials() {
	type registerInput struct {
		Body struct {
			Name     string `json:"name" minLength:"1" maxLength:"100"`
			Email    string `json:"email" format:"email" maxLength:"254"`
			Password string `json:"password" minLength:"8" maxLength:"128"`
			ReturnTo string `json:"returnTo,omitempty" maxLength:"500"`
		}
	}
	huma.Register(s.api, httpx.Op("register", http.MethodPost, "/auth/register", "Daftar dengan email dan kirim tautan verifikasi", httpx.Public),
		func(ctx context.Context, in *registerInput) (*cookieOutput, error) {
			name, err := validName(in.Body.Name)
			if err != nil {
				return nil, err
			}
			if err := httpx.Limit(ctx, s.pool, "register-ip", httpx.ClientFrom(ctx).IP, 40, time.Hour); err != nil {
				return nil, err
			}
			browser, err := s.register(ctx, registration{name: name, email: in.Body.Email, password: in.Body.Password, surface: s.surface(ctx), returnTo: safeReturn(in.Body.ReturnTo, home)})
			if browser == "" {
				return nil, err
			}
			// A mail failure still keeps the registration, and the resend button on the next screen recovers it.
			return &cookieOutput{SetCookie: []http.Cookie{s.cookie("registration", browser, 24*time.Hour)}, Body: okBody}, nil
		})

	// Huma skips embedded structs whose name is unexported.
	type BrowserCookie struct {
		Host    string `cookie:"__Host-registration"`
		Browser string `cookie:"registration"`
	}
	huma.Register(s.api, httpx.Op("resendVerification", http.MethodPost, "/auth/verification/resend", "Kirim ulang tautan verifikasi dari browser pendaftar", httpx.Public),
		func(ctx context.Context, in *BrowserCookie) (*httpx.Out[message], error) {
			if err := httpx.Limit(ctx, s.pool, "resend-ip", httpx.ClientFrom(ctx).IP, 40, time.Hour); err != nil {
				return nil, err
			}
			if err := s.resend(ctx, s.pick(in.Host, in.Browser)); err != nil {
				return nil, err
			}
			return httpx.OK(okBody), nil
		})

	type verifyInput struct {
		BrowserCookie
		Body struct {
			Token    string `json:"token" minLength:"20" maxLength:"100"`
			Password string `json:"password,omitempty" maxLength:"128" doc:"Wajib bila tautan dibuka di browser lain: kata sandi yang dibuat saat mendaftar"`
		}
	}
	huma.Register(s.api, httpx.Op("verifyEmail", http.MethodPost, "/auth/verification", "Aktifkan akun dari tautan email", httpx.Public),
		func(ctx context.Context, in *verifyInput) (*signedInOutput, error) {
			id, returnTo, err := s.verify(ctx, in.Body.Token, s.pick(in.Host, in.Browser), in.Body.Password)
			if err != nil {
				return nil, err
			}
			return s.signIn(ctx, id, returnTo, "registration")
		})

	type loginInput struct {
		Body struct {
			Email    string `json:"email" format:"email" maxLength:"254"`
			Password string `json:"password" minLength:"1" maxLength:"128"`
			ReturnTo string `json:"returnTo,omitempty" maxLength:"500"`
		}
	}
	huma.Register(s.api, httpx.Op("login", http.MethodPost, "/auth/login", "Masuk dengan email dan kata sandi", httpx.Public),
		func(ctx context.Context, in *loginInput) (*signedInOutput, error) {
			p, err := s.login(ctx, in.Body.Email, in.Body.Password)
			if err != nil {
				return nil, err
			}
			var session http.Cookie
			err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) (err error) {
				if err = p.hold(ctx, tx); err == nil {
					session, err = s.startSession(ctx, tx, p.accountID)
				}
				return err
			})
			if err != nil {
				return nil, err
			}
			return &signedInOutput{SetCookie: []http.Cookie{session}, Body: signedIn{ReturnTo: safeReturn(in.Body.ReturnTo, home)}}, nil
		})

	type forgotInput struct {
		Body struct {
			Email string `json:"email" format:"email" maxLength:"254"`
		}
	}
	huma.Register(s.api, httpx.Op("forgotPassword", http.MethodPost, "/auth/password/forgot", "Kirim tautan atur ulang kata sandi", httpx.Public),
		func(ctx context.Context, in *forgotInput) (*httpx.Out[message], error) {
			if err := httpx.Limit(ctx, s.pool, "forgot-ip", httpx.ClientFrom(ctx).IP, 40, time.Hour); err != nil {
				return nil, err
			}
			if err := s.forgotPassword(ctx, in.Body.Email, s.surface(ctx)); err != nil {
				return nil, err
			}
			return httpx.OK(okBody), nil
		})

	type resetInput struct {
		Body struct {
			Token    string `json:"token" minLength:"20" maxLength:"100"`
			Password string `json:"password" minLength:"8" maxLength:"128"`
		}
	}
	huma.Register(s.api, httpx.Op("resetPassword", http.MethodPost, "/auth/password/reset", "Buat kata sandi baru dari tautan email", httpx.Public),
		func(ctx context.Context, in *resetInput) (*signedInOutput, error) {
			if err := httpx.Limit(ctx, s.pool, "reset-ip", httpx.ClientFrom(ctx).IP, 40, time.Hour); err != nil {
				return nil, err
			}
			id, err := s.resetPassword(ctx, in.Body.Token, in.Body.Password)
			if err != nil {
				return nil, err
			}
			return s.signIn(ctx, id, home)
		})
}

// pick selects the cookie variant for the current scheme, so a plain cookie is never accepted on HTTPS.
func (s *Service) pick(host, plain string) string {
	if s.cfg.Secure() {
		return host
	}
	return plain
}

func (s *Service) registerGoogle() {
	type startInput struct {
		Surface  string `query:"surface" enum:"guru,school,pwa" default:"guru"`
		ReturnTo string `query:"returnTo" maxLength:"500"`
	}
	huma.Register(s.api, httpx.Op("startGoogle", http.MethodGet, "/auth/google/start", "Mulai masuk dengan Google", httpx.Public),
		func(ctx context.Context, in *startInput) (*redirect, error) {
			if err := httpx.Limit(ctx, s.pool, "google-ip", httpx.ClientFrom(ctx).IP, 60, 15*time.Minute); err != nil {
				return to(s.googleFailure(ctx, in.Surface, "terlalu-sering", nil)), nil
			}
			location, state, err := s.googleStart(ctx, in.Surface, safeReturn(in.ReturnTo, home), nil)
			if err != nil {
				return to(s.googleFailure(ctx, in.Surface, "google", err)), nil
			}
			return to(location, s.cookie("oauth", state, oauthLifetime)), nil
		})

	type callbackInput struct {
		Host   string `cookie:"__Host-oauth"`
		Plain  string `cookie:"oauth"`
		State  string `query:"state"`
		Code   string `query:"code"`
		Reason string `query:"error"`
	}
	for _, c := range []struct{ id, path, surface string }{
		{"googleCallback", "/auth/google/callback", SurfaceGuru},
		{"googleSchoolCallback", "/auth/google/school/callback", SurfaceSchool},
		{"googlePwaCallback", "/auth/google/pwa/callback", SurfacePWA},
	} {
		huma.Register(s.api, httpx.Op(c.id, http.MethodGet, c.path, "Kembali dari Google", httpx.Public),
			func(ctx context.Context, in *callbackInput) (*redirect, error) {
				done := s.cookie("oauth", "", 0)
				if in.Reason != "" {
					return to(s.googleFailure(ctx, c.surface, "dibatalkan", nil), done), nil
				}
				if in.State == "" || in.State != s.pick(in.Host, in.Plain) {
					return to(s.googleFailure(ctx, c.surface, "google", errState), done), nil
				}
				profile, returnTo, connectTo, err := s.googleProfile(ctx, c.surface, in.State, in.Code)
				if err != nil {
					return to(s.googleFailure(ctx, c.surface, "google", err), done), nil
				}
				if connectTo != nil {
					if err := s.connectGoogle(ctx, *connectTo, profile.Sub); err != nil {
						slog.Warn("google connect failed", "requestId", httpx.RequestID(ctx), "error", err)
						return to(s.origin(c.surface)+returnTo+"?galat=google-dipakai", done), nil
					}
					return to(s.origin(c.surface)+returnTo, done), nil
				}
				id, link, err := s.googleAccount(ctx, profile, returnTo)
				if err != nil {
					return nil, err
				}
				if link != "" {
					return to(s.origin(c.surface)+"/masuk/hubungkan", done, s.cookie("google-link", link, oauthLifetime)), nil
				}
				session, err := s.startSession(ctx, s.pool, id)
				if err != nil {
					return nil, err
				}
				return to(s.origin(c.surface)+returnTo, done, session), nil
			})
	}

	type LinkCookie struct {
		Host  string `cookie:"__Host-google-link"`
		Plain string `cookie:"google-link"`
	}
	huma.Register(s.api, httpx.Op("getGoogleLink", http.MethodGet, "/auth/google/link", "Akun yang menunggu bukti kepemilikan", httpx.Public),
		func(ctx context.Context, in *LinkCookie) (*httpx.Out[pendingLink], error) {
			p, err := s.pendingLink(ctx, s.pick(in.Host, in.Plain))
			return httpx.OK(p), err
		})

	type confirmInput struct {
		LinkCookie
		Body struct {
			Password string `json:"password" minLength:"1" maxLength:"128"`
		}
	}
	huma.Register(s.api, httpx.Op("confirmGoogleLink", http.MethodPost, "/auth/google/link", "Hubungkan Google setelah kata sandi benar", httpx.Public),
		func(ctx context.Context, in *confirmInput) (*signedInOutput, error) {
			session, returnTo, err := s.confirmLink(ctx, s.pick(in.Host, in.Plain), in.Body.Password)
			if err != nil {
				return nil, err
			}
			return &signedInOutput{SetCookie: []http.Cookie{session, s.cookie("google-link", "", 0)}, Body: signedIn{ReturnTo: returnTo}}, nil
		})
}

func (s *Service) registerProfile() {
	huma.Register(s.api, httpx.Op("getMe", http.MethodGet, "/me", "Akun yang sedang masuk", s.Require),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[me], error) {
			out := me{Account: From(ctx)}
			err := s.pool.QueryRow(ctx, `
				select school, grade, password_hash is not null, exists (select 1 from google_identities where account_id = a.id)
				from accounts a where id = $1`, out.ID).Scan(&out.School, &out.Grade, &out.HasPassword, &out.GoogleLinked)
			return httpx.OK(out), err
		})

	type updateInput struct {
		Body struct {
			Name     string `json:"name" minLength:"1" maxLength:"100"`
			Timezone string `json:"timezone" enum:"Asia/Jakarta,Asia/Makassar,Asia/Jayapura"`
			School   string `json:"school" maxLength:"100"`
			Grade    int    `json:"grade" minimum:"0" maximum:"6"`
		}
	}
	huma.Register(s.api, httpx.Op("updateMe", http.MethodPatch, "/me", "Ubah profil", s.Require),
		func(ctx context.Context, in *updateInput) (*httpx.Out[message], error) {
			name, err := validName(in.Body.Name)
			if err != nil {
				return nil, err
			}
			_, err = s.pool.Exec(ctx, `update accounts set name = $2, timezone = $3, school = $4, grade = $5, updated_at = now() where id = $1`,
				From(ctx).ID, name, in.Body.Timezone, strings.TrimSpace(in.Body.School), in.Body.Grade)
			return httpx.OK(okBody), err
		})

	type passwordInput struct {
		Body struct {
			CurrentPassword string `json:"currentPassword" minLength:"1" maxLength:"128"`
			NewPassword     string `json:"newPassword" minLength:"8" maxLength:"128"`
		}
	}
	huma.Register(s.api, httpx.Op("changePassword", http.MethodPost, "/me/password", "Ganti kata sandi dan akhiri sesi lain", s.Require),
		func(ctx context.Context, in *passwordInput) (*signedInOutput, error) {
			if err := s.changePassword(ctx, From(ctx).ID, in.Body.CurrentPassword, in.Body.NewPassword); err != nil {
				return nil, err
			}
			return s.signIn(ctx, From(ctx).ID, home)
		})

	type connectInput struct {
		Body struct {
			CurrentPassword string `json:"currentPassword" minLength:"1" maxLength:"128"`
			Surface         string `json:"surface" enum:"guru,school,pwa"`
			ReturnTo        string `json:"returnTo" maxLength:"500"`
		}
	}
	type connectOutput struct {
		SetCookie []http.Cookie `header:"Set-Cookie"`
		Body      struct {
			Location string `json:"location" doc:"Halaman persetujuan Google"`
		}
	}
	huma.Register(s.api, httpx.Op("connectGoogle", http.MethodPost, "/me/google", "Mulai menghubungkan Google setelah kata sandi benar", s.Require),
		func(ctx context.Context, in *connectInput) (*connectOutput, error) {
			id := From(ctx).ID
			// A connected Google account opens this one from then on, so an open session alone is not enough.
			if err := s.ProvePassword(ctx, id, in.Body.CurrentPassword); err != nil {
				return nil, err
			}
			location, state, err := s.googleStart(ctx, in.Body.Surface, safeReturn(in.Body.ReturnTo, home), &id)
			if err != nil {
				slog.Warn("google connect failed", "requestId", httpx.RequestID(ctx), "error", err)
				return nil, httpx.Fail(http.StatusBadGateway, "GOOGLE_UNAVAILABLE", "Google belum dapat dihubungi. Coba lagi nanti.")
			}
			out := &connectOutput{SetCookie: []http.Cookie{s.cookie("oauth", state, oauthLifetime)}}
			out.Body.Location = location
			return out, nil
		})

	huma.Register(s.api, httpx.Op("unlinkGoogle", http.MethodDelete, "/me/google", "Lepas akun Google", s.Require),
		func(ctx context.Context, in *SessionCookie) (*struct{}, error) {
			return nil, s.unlinkGoogle(ctx, From(ctx).ID, s.pick(in.Host, in.Plain))
		})

	huma.Register(s.api, httpx.Op("logout", http.MethodPost, "/auth/logout", "Keluar dari perangkat ini", httpx.Public),
		func(ctx context.Context, in *SessionCookie) (*SignedOut, error) {
			if err := s.endSession(ctx, s.pick(in.Host, in.Plain)); err != nil {
				return nil, err
			}
			return &SignedOut{SetCookie: []http.Cookie{s.cookie("session", "", 0)}, Clear: ClearCache, Body: okBody}, nil
		})
}
