package billing_test

import (
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
	"github.com/tacybanana/imajilearn/apps/api/internal/config"
)

func TestPersonalPlan(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	guru := app.SignUp("Guru", "guru@example.test")
	guru.Get("/plan").OK().Is("allowed", false).Is("personal.phase", "unpaid").Is("personal.payments", "simulation")
	invoice := guru.Post("/plan/invoices", nil).OK().Str("id")
	app.SignUp("Lain", "lain@example.test").Post("/invoices/"+invoice+"/simulated-payment", nil).Fails(404, "INVOICE_NOT_FOUND")
	guru.Post("/invoices/"+invoice+"/simulated-payment", nil).OK().Is("status", "paid")
	guru.Get("/plan").OK().Is("allowed", true).Is("personal.phase", "active").Is("personal.invoices.0.simulated", true)

	// Paying again before the end adds a full period instead of losing the remaining days.
	next := guru.Post("/plan/invoices", nil).OK().Str("id")
	guru.Post("/invoices/"+next+"/simulated-payment", nil).OK()
	if n := app.Count(`select count(*) from subscriptions where active_until > now() + interval '59 days'`); n != 1 {
		t.Fatal("renewal lost days")
	}
}

func TestPaymentsStayClosedWithoutSimulation(t *testing.T) {
	t.Parallel()
	app := apitest.New(t, func(c *config.Config) { c.SimulatePayments = false })
	guru := app.SignUp("Guru", "guru@example.test")
	guru.Post("/plan/invoices", nil).Fails(503, "PAYMENTS_CLOSED")
	guru.Post("/invoices/00000000-0000-4000-8000-000000000000/simulated-payment", nil).Fails(503, "PAYMENTS_CLOSED")
}
