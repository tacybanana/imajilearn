package billing_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
)

func send(app *apitest.App, simulated bool) billing.Notices {
	app.T.Helper()
	n, err := billing.SendNotices(context.Background(), app.Pool, app.Mail, app.Config.GuruOrigin, app.Config.SchoolOrigin, simulated)
	if err != nil {
		app.T.Fatal(err)
	}
	return n
}

func TestReminders(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.PaidSchool("SD Uji", "admin@example.test")
	app.Join(admin, "Guru", "guru@example.test", "TEACHER")
	app.PaidGuru("Mandiri", "mandiri@example.test")
	app.Mail.Take()
	subjects := func() (out []string) {
		for _, m := range app.Mail.Take() {
			out = append(out, m.To+": "+m.Subject)
		}
		return out
	}

	if n := send(app, true); n.Sent != 0 {
		t.Fatalf("%d reminders with a month left", n.Sent)
	}
	app.Exec(`update subscriptions set active_until = now() + interval '6 days'`)
	if n := send(app, false); n.Sent != 0 {
		t.Fatal("a simulated plan counts as a real one")
	}
	send(app, true)
	got := strings.Join(subjects(), "\n")
	if !strings.Contains(got, "admin@example.test: Paket Sekolah akan berakhir") || !strings.Contains(got, "mandiri@example.test: Paket Guru akan berakhir") || strings.Contains(got, "guru@example.test") {
		t.Fatal(got)
	}
	if n := send(app, true); n.Sent != 0 || n.Skipped != 2 {
		t.Fatalf("a second run: %+v", n)
	}

	app.Exec(`update subscriptions set active_until = now() - interval '1 hour'`)
	send(app, true)
	mails := app.Mail.Take()
	if len(mails) != 2 || !strings.Contains(mails[0].Text+mails[1].Text, "Pembuatan dengan AI sudah berhenti") {
		t.Fatalf("%+v", mails)
	}
	app.Exec(`update subscriptions set active_until = now() - interval '8 days'`)
	send(app, true)
	if got := subjects(); len(got) != 2 || !strings.HasSuffix(got[0], "telah berakhir") {
		t.Fatal(got)
	}
	// After a renewal nothing is due, and later the series starts again.
	app.Exec(`update subscriptions set active_until = now() + interval '30 days'`)
	if n := send(app, true); n != (billing.Notices{}) {
		t.Fatalf("after a renewal: %+v", n)
	}
	app.Exec(`update subscriptions set active_until = now() + interval '5 days'`)
	if n := send(app, true); n.Sent != 2 {
		t.Fatalf("the next period: %+v", n)
	}
	app.Exec(`update subscriptions set active_until = now() - interval '15 days'`)
	if n := send(app, true); n != (billing.Notices{}) {
		t.Fatalf("long after the end: %+v", n)
	}
}

func TestFailedMailIsTriedAgain(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	app.PaidGuru("Mandiri", "mandiri@example.test")
	app.Mail.Take()
	app.Exec(`update subscriptions set active_until = now() + interval '2 days'`)
	app.Mail.Fail = errors.New("down")
	if n := send(app, true); n.Failed != 1 {
		t.Fatalf("%+v", n)
	}
	app.Mail.Fail = nil
	if n := send(app, true); n.Sent != 0 {
		t.Fatal("tried again at once")
	}
	app.Exec(`update billing_mails set tried_at = now() - interval '11 minutes'`)
	if n := send(app, true); n.Sent != 1 {
		t.Fatalf("%+v", n)
	}
	app.Exec(`update billing_mails set sent_at = null, tried_at = now() - interval '1 hour', created_at = now() - interval '1 day'`)
	if n := send(app, true); n.Sent != 0 {
		t.Fatal("sent after the provider forgot the key")
	}
}

func TestReceiptOnlyForRealPayments(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.PaidGuru("Mandiri", "mandiri@example.test")
	app.Mail.Take()
	if n := send(app, true); n.Sent != 0 {
		t.Fatal("a simulated payment got a receipt")
	}
	app.Exec(`insert into invoices (subscription_id, created_by, period_days, amount, simulated, status, provider_ref, paid_at) select id, $1, 30, 1250000, false, 'paid', 'uji-1', now() from subscriptions`, guru.ID)
	send(app, false)
	mails := app.Mail.Take()
	if len(mails) != 1 || !strings.Contains(mails[0].Text, "Rp1.250.000") || !strings.Contains(mails[0].Text, "uji-1") {
		t.Fatalf("%+v", mails)
	}
	if n := send(app, false); n.Sent != 0 {
		t.Fatal("two receipts for one payment")
	}
}
