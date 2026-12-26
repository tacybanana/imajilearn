package accounts

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
	"github.com/tacybanana/imajilearn/apps/api/internal/secret"
)

var (
	errLinkInvalid = httpx.Fail(http.StatusGone, "LINK_EXPIRED", "Tautan sudah dipakai atau kedaluwarsa. Minta tautan baru.")
	errMail        = httpx.Fail(http.StatusBadGateway, "MAIL_FAILED", "Email belum terkirim. Coba kirim ulang.")
	errEmailTaken  = httpx.Fail(http.StatusConflict, "ACCOUNT_EXISTS", "Email ini sudah punya akun. Masuk untuk melanjutkan.")
)

type registration struct {
	name, email, password, surface, returnTo string
}

// register stores the credentials and mails the confirmation link. The returned secret identifies this
// browser, which lets it resend the link and be signed in when the link is opened.
func (s *Service) register(ctx context.Context, in registration) (string, error) {
	email := normalizeEmail(in.email)
	if err := httpx.Limit(ctx, s.pool, "register-email", email, 4, time.Hour); err != nil {
		return "", err
	}
	hash, err := hashPassword(ctx, in.password)
	if err != nil {
		return "", err
	}
	exists, err := s.emailExists(ctx, s.pool, email)
	if err != nil {
		return "", err
	}
	browser := secret.New()
	if exists {
		// The response stays the same either way, so this form cannot be used to look up who has an account.
		return browser, s.deliver(ctx, mail.Compose(email, "exists/"+secret.New(), "Kamu sudah punya akun ImajiLearn",
			[]string{"Ada pendaftaran baru memakai email ini, padahal akunnya sudah ada. Masuk dengan akun tersebut, atau atur ulang kata sandi bila lupa.",
				"Abaikan email ini bila bukan kamu yang mendaftar."},
			"Masuk", s.origin(in.surface)+"/masuk?lanjut="+url.QueryEscape(in.returnTo)))
	}
	token := secret.New()
	_, err = s.pool.Exec(ctx, `
		insert into registrations (secret_hash, token_hash, email, name, password_hash, surface, return_to, expires_at)
		values ($1, $2, $3, $4, $5, $6, $7, now() + $8::interval)`,
		secret.Hash(browser), secret.Hash(token), email, in.name, hash, in.surface, in.returnTo, linkLifetime)
	if err != nil {
		return "", err
	}
	return browser, s.sendVerification(ctx, email, in.surface, token)
}

// sendVerification counts every mail to an address, whether it comes from a new registration or from the resend button.
// The text leaves out the name, because a stranger may have typed it.
func (s *Service) sendVerification(ctx context.Context, email, surface, token string) error {
	if err := httpx.Limit(ctx, s.pool, "verify-mail", email, 8, time.Hour); err != nil {
		return err
	}
	return s.deliver(ctx, mail.Compose(email, "verify/"+token[:16], "Verifikasi email ImajiLearn",
		[]string{"Buka tautan ini untuk mengaktifkan akunmu. Tautan berlaku satu jam dan hanya dapat dipakai sekali.",
			"Abaikan email ini bila bukan kamu yang mendaftar."},
		"Verifikasi email", s.origin(surface)+"/verifikasi#token="+token))
}

func (s *Service) deliver(ctx context.Context, m mail.Message) error {
	if err := s.mail.Send(ctx, m); err != nil {
		slog.Error("mail failed", "requestId", httpx.RequestID(ctx), "error", err)
		return errMail
	}
	return nil
}

func (s *Service) emailExists(ctx context.Context, q db.Q, email string) (ok bool, err error) {
	err = q.QueryRow(ctx, `select exists (select 1 from accounts where email = $1)`, email).Scan(&ok)
	return ok, err
}

// resend replaces the link, so an older email stops working.
func (s *Service) resend(ctx context.Context, browser string) error {
	token := secret.New()
	var email, surface string
	err := s.pool.QueryRow(ctx, `
		update registrations set token_hash = $2, expires_at = now() + $3::interval, sent_count = sent_count + 1
		where secret_hash = $1 and expires_at > now() - interval '1 day' and sent_count < 5
		returning email, surface`, secret.Hash(browser), secret.Hash(token), linkLifetime).Scan(&email, &surface)
	if errors.Is(err, pgx.ErrNoRows) {
		return httpx.Fail(http.StatusConflict, "RESEND_UNAVAILABLE", "Tautan tidak dapat dikirim ulang. Daftar kembali untuk mendapat tautan baru.")
	}
	if err != nil {
		return err
	}
	return s.sendVerification(ctx, email, surface, token)
}

var errRegistrant = httpx.Fail(http.StatusConflict, "REGISTRATION_PASSWORD_REQUIRED", "Masukkan kata sandi yang kamu buat saat mendaftar.")

// verify activates an account. The link proves the mailbox, but anyone can type someone else's email with a password of their own.
// So the link has to be opened in the browser that registered, or together with the password chosen there.
func (s *Service) verify(ctx context.Context, token, browser, password string) (accountID, returnTo string, err error) {
	var chosen string
	var sameBrowser bool
	err = s.pool.QueryRow(ctx, `select password_hash, secret_hash = $2 from registrations where token_hash = $1 and expires_at > now()`,
		secret.Hash(token), secret.Hash(browser)).Scan(&chosen, &sameBrowser)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", "", errLinkInvalid
	}
	if err != nil {
		return "", "", err
	}
	if !sameBrowser {
		if password == "" {
			return "", "", errRegistrant
		}
		if err := httpx.Limit(ctx, s.pool, "verify", token, 10, time.Hour); err != nil {
			return "", "", err
		}
		if !verifyPassword(ctx, password, chosen) {
			return "", "", httpx.FailField("password", "Kata sandi berbeda dari yang dibuat saat mendaftar.")
		}
	}
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		var email, name, hash string
		err := tx.QueryRow(ctx, `
			delete from registrations where token_hash = $1 and expires_at > now()
			returning email, name, password_hash, return_to`, secret.Hash(token)).Scan(&email, &name, &hash, &returnTo)
		if errors.Is(err, pgx.ErrNoRows) {
			return errLinkInvalid
		}
		if err != nil {
			return err
		}
		err = tx.QueryRow(ctx, `insert into accounts (email, name, password_hash) values ($1, $2, $3) returning id`,
			email, name, hash).Scan(&accountID)
		if db.IsUnique(err, "accounts_email_key") {
			return errEmailTaken
		}
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `delete from registrations where email = $1`, email)
		return err
	})
	return accountID, returnTo, err
}

// login returns the account for a correct email and password, with the hash that was matched.
func (s *Service) login(ctx context.Context, email, password string) (proof, error) {
	email = normalizeEmail(email)
	ip := httpx.ClientFrom(ctx).IP
	if err := httpx.Limit(ctx, s.pool, "login-ip", ip, 60, 15*time.Minute); err != nil {
		return proof{}, err
	}
	if err := httpx.Limit(ctx, s.pool, "login", email+"|"+ip, 5, 15*time.Minute); err != nil {
		return proof{}, err
	}
	// Guesses spread over many addresses still meet a limit. It is high, because reaching it also shuts the owner out until a reset.
	if err := httpx.Limit(ctx, s.pool, "login-email", email, 300, time.Hour); err != nil {
		return proof{}, err
	}
	var id string
	var hash *string
	err := s.pool.QueryRow(ctx, `select id, password_hash from accounts where email = $1`, email).Scan(&id, &hash)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return proof{}, err
	}
	if hash == nil {
		pending, err := s.pendingMatches(ctx, email, password)
		if err != nil {
			return proof{}, err
		}
		if pending {
			return proof{}, httpx.Fail(http.StatusForbidden, "EMAIL_UNVERIFIED", "Buka tautan verifikasi yang dikirim ke emailmu sebelum masuk.")
		}
		return proof{}, errCredentials
	}
	if !verifyPassword(ctx, password, *hash) {
		return proof{}, errCredentials
	}
	return proof{id, *hash}, httpx.ClearLimit(ctx, s.pool, "login", email+"|"+ip)
}

// proof is a password that was right a moment ago.
type proof struct{ accountID, hash string }

// hold locks the account while its password is still the proven one. A reset takes the same lock before it ends the sessions,
// so a sign-in that raced it either finds the new password or is ended with the others.
func (p proof) hold(ctx context.Context, tx pgx.Tx) error {
	tag, err := tx.Exec(ctx, `select 1 from accounts where id = $1 and password_hash = $2 for share`, p.accountID, p.hash)
	if err == nil && tag.RowsAffected() == 0 {
		err = errCredentials
	}
	return err
}

var errCredentials = httpx.Fail(http.StatusUnauthorized, "INVALID_CREDENTIALS", "Email atau kata sandi salah.")

// pendingMatches always spends one password check, so response time does not reveal whether the email is known.
func (s *Service) pendingMatches(ctx context.Context, email, password string) (bool, error) {
	hash := dummyHash
	err := s.pool.QueryRow(ctx, `
		select password_hash from registrations where email = $1 and expires_at > now()
		order by created_at desc limit 1`, email).Scan(&hash)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return false, err
	}
	return verifyPassword(ctx, password, hash), nil
}

func (s *Service) forgotPassword(ctx context.Context, email, surface string) error {
	email = normalizeEmail(email)
	if err := httpx.Limit(ctx, s.pool, "forgot", email, 4, time.Hour); err != nil {
		return err
	}
	token := secret.New()
	tag, err := s.pool.Exec(ctx, `
		insert into password_resets (token_hash, account_id, expires_at)
		select $1, id, now() + $3::interval from accounts where email = $2`, secret.Hash(token), email, linkLifetime)
	if err != nil || tag.RowsAffected() == 0 {
		return err
	}
	return s.deliver(ctx, mail.Compose(email, "reset/"+token[:16], "Atur ulang kata sandi ImajiLearn",
		[]string{"Buka tautan ini untuk membuat kata sandi baru. Tautan berlaku satu jam dan hanya dapat dipakai sekali.",
			"Akun Google yang terhubung ikut dilepas dan dapat dihubungkan lagi setelah masuk.",
			"Abaikan email ini bila kamu tidak memintanya. Kata sandi lama tetap berlaku."},
		"Buat kata sandi baru", s.origin(surface)+"/atur-ulang#token="+token))
}

// resetPassword proves mailbox ownership, so it also ends every session and every other reset link.
func (s *Service) resetPassword(ctx context.Context, token, password string) (id string, err error) {
	// Hashing is expensive, so a made-up token is turned away first.
	var live bool
	if err := s.pool.QueryRow(ctx, `select exists (select 1 from password_resets where token_hash = $1 and expires_at > now())`, secret.Hash(token)).Scan(&live); err != nil {
		return "", err
	}
	if !live {
		return "", errLinkInvalid
	}
	hash, err := hashPassword(ctx, password)
	if err != nil {
		return "", err
	}
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		err := tx.QueryRow(ctx, `delete from password_resets where token_hash = $1 and expires_at > now() returning account_id`, secret.Hash(token)).Scan(&id)
		if errors.Is(err, pgx.ErrNoRows) {
			return errLinkInvalid
		}
		if err != nil {
			return err
		}
		// Whoever knew the old password may have connected a Google account of their own. Without a password, Google is the owner's way in.
		if _, err := tx.Exec(ctx, `delete from google_identities g using accounts a where a.id = g.account_id and a.id = $1 and a.password_hash is not null`, id); err != nil {
			return err
		}
		return replacePassword(ctx, tx, id, hash)
	})
	return id, err
}

func replacePassword(ctx context.Context, tx pgx.Tx, id, hash string) error {
	if _, err := tx.Exec(ctx, `update accounts set password_hash = $2, updated_at = now() where id = $1`, id, hash); err != nil {
		return err
	}
	for _, sql := range []string{
		`delete from password_resets where account_id = $1`,
		`delete from google_links where account_id = $1`,
		`delete from oauth_states where account_id = $1`,
		`delete from sessions where account_id = $1`,
	} {
		if _, err := tx.Exec(ctx, sql, id); err != nil {
			return err
		}
	}
	return nil
}

// ProvePassword asks the signed-in owner for the password again before a change to how the account is opened.
func (s *Service) ProvePassword(ctx context.Context, id, current string) error {
	if err := httpx.Limit(ctx, s.pool, "password", id, 10, time.Hour); err != nil {
		return err
	}
	var old *string
	if err := s.pool.QueryRow(ctx, `select password_hash from accounts where id = $1`, id).Scan(&old); err != nil {
		return err
	}
	if old == nil {
		return httpx.Fail(http.StatusConflict, "NO_PASSWORD", "Akun ini masuk lewat Google. Buat kata sandi lewat tautan yang dikirim ke email.")
	}
	if !verifyPassword(ctx, current, *old) {
		return httpx.FailField("currentPassword", "Kata sandi saat ini salah.")
	}
	return nil
}

func (s *Service) changePassword(ctx context.Context, id, current, next string) error {
	if err := s.ProvePassword(ctx, id, current); err != nil {
		return err
	}
	hash, err := hashPassword(ctx, next)
	if err != nil {
		return err
	}
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error { return replacePassword(ctx, tx, id, hash) })
}
