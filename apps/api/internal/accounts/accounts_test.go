package accounts_test

import (
	"strings"
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
	"github.com/tacybanana/imajilearn/apps/api/internal/testdb"
)

func TestMain(m *testing.M) { testdb.Main(m) }

type body = map[string]any

const invite = "/gabung#undangan=ABCD.rahasia"

func TestRegistrationNeedsVerifiedEmail(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	c := app.School()
	c.Post("/auth/register", body{"name": " Bu   Sari ", "email": "Sari@Example.test", "password": apitest.Password, "returnTo": invite}).OK()
	if n := app.Count(`select count(*) from accounts`); n != 0 {
		t.Fatalf("%d accounts exist before verification", n)
	}
	c.Post("/auth/login", body{"email": "sari@example.test", "password": apitest.Password}).Fails(403, "EMAIL_UNVERIFIED")
	c.Post("/auth/login", body{"email": "sari@example.test", "password": "salah-sekali"}).Fails(401, "INVALID_CREDENTIALS")

	link := app.Link("sari@example.test")
	if !strings.HasPrefix(link.String(), app.Config.SchoolOrigin+"/verifikasi#") {
		t.Fatalf("link opens %s", link)
	}
	token := body{"token": apitest.Token(link)}
	c.Post("/auth/verification", token).OK().Is("returnTo", invite)
	c.Get("/me").OK().Is("email", "sari@example.test").Is("name", "Bu Sari").Is("hasPassword", true)
	c.Post("/auth/verification", token).Fails(410, "LINK_EXPIRED")
}

func TestVerificationInAnotherBrowserNeedsThePassword(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	app.Guru().Post("/auth/register", body{"name": "Sari", "email": "a@example.test", "password": apitest.Password, "returnTo": invite}).OK()
	phone := app.Guru()
	token := apitest.Token(app.Link("a@example.test"))
	phone.Post("/auth/verification", body{"token": token}).Fails(409, "REGISTRATION_PASSWORD_REQUIRED")
	phone.Post("/auth/verification", body{"token": token, "password": "bukan-ini"}).Fails(422, "VALIDATION_FAILED")
	if n := app.Count(`select count(*) from accounts`); n != 0 {
		t.Fatal("the link alone activated an account")
	}
	phone.Post("/auth/verification", body{"token": token, "password": apitest.Password}).OK().Is("returnTo", invite)
	phone.Get("/me").OK().Is("email", "a@example.test")
}

func TestVerificationPasswordCannotBeGuessed(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	app.Guru().Post("/auth/register", body{"name": "Sari", "email": "a@example.test", "password": apitest.Password}).OK()
	token := apitest.Token(app.Link("a@example.test"))
	for range 10 {
		app.Guru().Post("/auth/verification", body{"token": token, "password": "bukan-ini"}).Fails(422, "VALIDATION_FAILED")
	}
	app.Guru().Post("/auth/verification", body{"token": token, "password": apitest.Password}).Fails(429, "RATE_LIMITED")
}

func TestSomeoneElseCannotPreclaimAnEmail(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	app.Guru().Post("/auth/register", body{"name": "X", "email": "korban@example.test", "password": "milik-penyerang"}).OK()
	stolen := app.Link("korban@example.test")

	app.SignUp("Korban", "korban@example.test")
	app.Guru().Post("/auth/login", body{"email": "korban@example.test", "password": "milik-penyerang"}).Fails(401, "INVALID_CREDENTIALS")
	app.Guru().Post("/auth/verification", body{"token": apitest.Token(stolen)}).Fails(410, "LINK_EXPIRED")
}

func TestRegisteringAnExistingEmailRevealsNothing(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	app.SignUp("Sari", "sari@example.test")
	c := app.Guru()
	known := c.Post("/auth/register", body{"name": "Lain", "email": "sari@example.test", "password": "kata-sandi-lain"}).OK()
	unknown := c.Post("/auth/register", body{"name": "Lain", "email": "baru@example.test", "password": "kata-sandi-lain"}).OK()
	if string(known.Raw) != string(unknown.Raw) {
		t.Fatalf("responses differ: %s and %s", known.Raw, unknown.Raw)
	}
	if link := app.Link("sari@example.test"); link.Path != "/masuk" {
		t.Fatalf("existing owner was sent to %s", link)
	}
	app.Guru().Post("/auth/login", body{"email": "sari@example.test", "password": "kata-sandi-lain"}).Fails(401, "INVALID_CREDENTIALS")
}

func TestResendReplacesTheLinkAndLinksExpire(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	c := app.Guru()
	c.Post("/auth/verification/resend", nil).Fails(409, "RESEND_UNAVAILABLE")
	c.Post("/auth/register", body{"name": "Sari", "email": "a@example.test", "password": apitest.Password}).OK()
	first := app.Link("a@example.test")
	c.Post("/auth/verification/resend", nil).OK()
	second := app.Link("a@example.test")
	c.Post("/auth/verification", body{"token": apitest.Token(first)}).Fails(410, "LINK_EXPIRED")
	app.Exec(`update registrations set expires_at = now() - interval '1 second'`)
	c.Post("/auth/verification", body{"token": apitest.Token(second)}).Fails(410, "LINK_EXPIRED")
	c.Post("/auth/verification/resend", nil).OK()
	c.Post("/auth/verification", body{"token": apitest.Token(app.Link("a@example.test"))}).OK()
}

func TestMailFailureKeepsTheRegistration(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	app.Mail.Fail = errTest
	c := app.Guru()
	c.Post("/auth/register", body{"name": "Sari", "email": "a@example.test", "password": apitest.Password}).OK()
	c.Post("/auth/verification/resend", nil).Fails(502, "MAIL_FAILED")
	app.Mail.Fail = nil
	c.Post("/auth/verification/resend", nil).OK()
	c.Post("/auth/verification", body{"token": apitest.Token(app.Link("a@example.test"))}).OK()
}

func TestLoginLimitAndOldHashes(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	// Produced by Node's crypto.scryptSync, the way the previous product stored passwords.
	app.Exec(`insert into accounts (email, name, password_hash) values ('lama@example.test', 'Lama', $1)`,
		"scrypt$32768$8$1$00112233445566778899aabbccddeeff$4453f90e7c07520c6a27598529c046e44e8cbd18a43fdfe692d58331b0a916358644b09f9ac5ce73b064d6b573fff5cc2d0201ad7341caf28eb2eccd6f00c9ab")
	c := app.Guru()
	c.Post("/auth/login", body{"email": "lama@example.test", "password": "kata-sandi-lama"}).OK()
	for range 5 {
		c.Post("/auth/login", body{"email": "lama@example.test", "password": "salah-sekali"}).Fails(401, "INVALID_CREDENTIALS")
	}
	c.Post("/auth/login", body{"email": "lama@example.test", "password": "kata-sandi-lama"}).Fails(429, "RATE_LIMITED")
	c.Post("/auth/login", body{"email": "lain@example.test", "password": "salah-sekali"}).Fails(401, "INVALID_CREDENTIALS")
}

func TestGuessesFromManyAddressesMeetALimit(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	app.SignUp("Sari", "a@example.test")
	wrong := body{"email": "a@example.test", "password": "salah-sekali"}
	app.Guru().Post("/auth/login", wrong).Fails(401, "INVALID_CREDENTIALS")
	app.Exec(`delete from rate_limits where key not like 'login-email:%'`)
	app.Exec(`update rate_limits set count = 300`)
	app.Guru().Post("/auth/login", wrong).Fails(429, "RATE_LIMITED")
}

func TestReturnPathStaysInsideTheApp(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	app.SignUp("Sari", "a@example.test")
	for _, path := range []string{"https://evil.example", "//evil.example", `/\evil.example`, "/.//evil.example", "/a/..//evil.example", "/%2e%2E//evil.example", "javascript:alert(1)", "/a\nb"} {
		app.Guru().Post("/auth/login", body{"email": "a@example.test", "password": apitest.Password, "returnTo": path}).OK().Is("returnTo", "/beranda")
	}
}

func TestPasswordResetEndsEverySession(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	old := app.SignUp("Sari", "a@example.test")
	c := app.Guru()
	c.Post("/auth/password/forgot", body{"email": "tidak-ada@example.test"}).OK()
	if len(app.Mail.Take()) != 0 {
		t.Fatal("mail was sent to an unknown address")
	}
	c.Post("/auth/password/forgot", body{"email": "a@example.test"}).OK()
	token := apitest.Token(app.Link("a@example.test"))
	c.Post("/auth/password/reset", body{"token": token, "password": "kata-sandi-baru"}).OK()
	c.Get("/me").OK()
	old.Get("/me").Fails(401, "UNAUTHENTICATED")
	c.Post("/auth/password/reset", body{"token": token, "password": "kata-sandi-lagi"}).Fails(410, "LINK_EXPIRED")
	c.Post("/auth/login", body{"email": "a@example.test", "password": apitest.Password}).Fails(401, "INVALID_CREDENTIALS")
}

func TestPasswordResetIsLimited(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	made := body{"token": strings.Repeat("x", 43), "password": "kata-sandi-baru"}
	for range 40 {
		app.Guru().Post("/auth/password/reset", made).Fails(410, "LINK_EXPIRED")
	}
	app.Guru().Post("/auth/password/reset", made).Fails(429, "RATE_LIMITED")
}

func TestSessionLifecycle(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	c := app.SignUp("Sari", "a@example.test")
	c.Do("PATCH", "/me", body{"name": "Sari Dewi", "timezone": "Asia/Makassar", "school": " SDN Contoh ", "grade": 5}).OK()
	c.Get("/me").OK().Is("name", "Sari Dewi").Is("timezone", "Asia/Makassar").Is("school", "SDN Contoh").Is("grade", 5)
	c.Do("PATCH", "/me", body{"name": "Sari", "timezone": "Europe/Paris", "school": "", "grade": 0}).Fails(422, "VALIDATION_FAILED")
	c.Post("/me/password", body{"currentPassword": "salah", "newPassword": "kata-sandi-baru"}).Fails(422, "VALIDATION_FAILED")

	other := app.Guru()
	other.Post("/auth/login", body{"email": "a@example.test", "password": apitest.Password}).OK()
	c.Post("/me/password", body{"currentPassword": apitest.Password, "newPassword": "kata-sandi-baru"}).OK()
	other.Get("/me").Fails(401, "UNAUTHENTICATED")

	app.Exec(`update sessions set last_seen_at = now() - interval '25 hours'`)
	c.Get("/me").Fails(401, "UNAUTHENTICATED")
	c.Post("/auth/login", body{"email": "a@example.test", "password": "kata-sandi-baru"}).OK()
	app.Exec(`update sessions set expires_at = now()`)
	c.Get("/me").Fails(401, "UNAUTHENTICATED")
	c.Post("/auth/login", body{"email": "a@example.test", "password": "kata-sandi-baru"}).OK()
	c.Post("/auth/logout", nil).OK()
	c.Get("/me").Fails(401, "UNAUTHENTICATED")
}
