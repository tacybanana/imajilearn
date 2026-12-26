package ops_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

type body = map[string]any

// open makes one of two school admins a Super Admin as well.
func open(t *testing.T) (app *apitest.App, root, school *apitest.Client, id string) {
	t.Helper()
	app = apitest.New(t)
	root = app.SignUp("Operator Platform", "platform@example.test")
	app.Admit(root)
	school = app.PaidSchool("SD Uji", "admin@example.test")
	return app, root, school, school.Get("/school").Str("id")
}

func TestOnlyListedAccountsGetIn(t *testing.T) {
	t.Parallel()
	app, root, school, id := open(t)
	limits := body{"seats": 1, "aiSchool": nil, "aiMember": nil, "version": 1}
	for name, c := range map[string]*apitest.Client{"school admin": school, "teacher": app.PaidGuru("Guru", "guru@example.test")} {
		t.Run(name, func(t *testing.T) {
			c.Get("/platform").Fails(404, "NOT_FOUND")
			c.Get("/platform/schools").Fails(404, "NOT_FOUND")
			c.Get("/platform/ai-balance").Fails(404, "NOT_FOUND")
			c.Do("PUT", "/platform/schools/"+id+"/limits", limits).Fails(404, "NOT_FOUND")
			c.Do("PUT", "/platform/settings", body{"aiTeacherLimit": 1, "kieIdrPerCredit": nil, "version": 1}).Fails(404, "NOT_FOUND")
		})
	}
	app.School().Get("/platform").Fails(401, "UNAUTHENTICATED")
	// The console opens no door to the school itself.
	root.Get("/platform").OK()
	root.Get("/school/classes").Fails(404, "SCHOOL_NOT_FOUND")
}

func TestLimitsTakeEffect(t *testing.T) {
	t.Parallel()
	_, root, school, id := open(t)
	path := "/platform/schools/" + id + "/limits"
	root.Get("/platform/schools").OK().Is("items.0.name", "SD Uji").Is("items.0.phase", "active").Is("items.0.members", 1).Is("items.0.limits.seats", "").Is("next", "")
	root.Do("PUT", path, body{"seats": -1, "aiSchool": nil, "aiMember": nil, "version": 1}).Fails(422, "VALIDATION_FAILED")
	root.Do("PUT", path, body{"seats": 1, "aiSchool": 0, "aiMember": nil, "version": 1}).OK().Is("limits.seats", 1).Is("limits.version", 2)
	root.Do("PUT", path, body{"seats": 9, "aiSchool": nil, "aiMember": nil, "version": 1}).Fails(409, "VERSION_CONFLICT")
	invite := body{"email": "b@example.test", "role": "TEACHER", "sendEmail": false}
	school.Post("/school/invitations", invite).Fails(409, "SCHOOL_SEATS_FULL")
	school.Get("/school").OK().Is("seats.limit", 1).Is("seats.used", 1)

	school.Upload("/materials", map[string]string{"id": "00000000-0000-4000-8000-000000000001", "title": "Air", "text": "Air mengalir."}, "", nil).OK()
	media := school.Post("/media", body{"materialId": "00000000-0000-4000-8000-000000000001", "kind": "reading", "pages": []int{}}).OK().Str("id")
	school.Post("/media/"+media+"/generation", nil).Fails(429, "AI_DAILY_LIMIT")

	root.Do("PUT", path, body{"seats": nil, "aiSchool": nil, "aiMember": nil, "version": 2}).OK()
	school.Post("/school/invitations", invite).OK()
	school.Post("/media/"+media+"/generation", nil).OK()
	root.Get("/platform/schools").OK().Is("items.0.limits.usedToday", 1)
	root.Get("/platform").OK().Is("events.0.school", "SD Uji").Is("events.0.after.seats", "").Is("events.0.before.seats", 1).Is("events.0.actor", "Operator Platform")
}

func TestTeacherLimitAndRate(t *testing.T) {
	t.Parallel()
	app, root, _, _ := open(t)
	guru := app.PaidGuru("Guru", "guru@example.test")
	guru.Upload("/materials", map[string]string{"id": "00000000-0000-4000-8000-000000000002", "title": "Air", "text": "Air mengalir."}, "", nil).OK()
	media := guru.Post("/media", body{"materialId": "00000000-0000-4000-8000-000000000002", "kind": "reading", "pages": []int{}}).OK().Str("id")
	root.Do("PUT", "/platform/settings", body{"aiTeacherLimit": 0, "kieIdrPerCredit": 85.5, "version": 1}).OK().Is("version", 2)
	guru.Post("/media/"+media+"/generation", nil).Fails(429, "AI_DAILY_LIMIT")
	root.Do("PUT", "/platform/settings", body{"aiTeacherLimit": nil, "kieIdrPerCredit": 85.5, "version": 2}).OK()
	guru.Post("/media/"+media+"/generation", nil).OK()

	app.Exec(`delete from ai_calls`)
	app.Exec(`insert into ai_calls (unit_id, provider, model, tokens, credits, failed) select id, p.name, 'uji', p.tokens, p.credits, false from (select id from ai_units limit 1) u,
		(values ('kie.ai', null::int, 10.5), ('kie.ai', null, null), ('teks', 120, null)) p(name, tokens, credits)`)
	got := root.Get("/platform").OK()
	got.Is("usage.0.provider", "kie.ai").Is("usage.0.requests", 2).Is("usage.0.creditsReported", 1).Is("usage.0.tokens", "").Is("usage.0.estimatedIdr", 898)
	got.Is("usage.1.tokens", 120).Is("usage.1.credits", "").Is("usage.1.estimatedIdr", "")
}

func TestIncomeCountsRealPaymentsOnly(t *testing.T) {
	t.Parallel()
	app, root, school, _ := open(t)
	root.Get("/platform").OK().Is("income", 0).Is("payments", 0).Is("schoolPlans.active", 1)
	app.Exec(`insert into invoices (subscription_id, created_by, period_days, amount, simulated, status, provider_ref, paid_at) select id, $1, 30, 250000, false, 'paid', 'uji-1', now() from subscriptions where school_id is not null`, school.ID)
	got := root.Get("/platform").OK().Is("income", 250000).Is("payments", 1)
	if strings.Contains(string(got.Raw), "admin@example.test") {
		t.Fatal("the console shows an email address")
	}
}

func TestBalance(t *testing.T) {
	t.Parallel()
	app, root, _, _ := open(t)
	root.Get("/platform/ai-balance").OK().Is("status", "unconfigured").Is("credits", "")
	app.AI.Balance = func(context.Context) (float64, error) { return 42.5, nil }
	root.Get("/platform/ai-balance").OK().Is("status", "ready").Is("credits", 42.5)
	app.AI.Balance = func(context.Context) (float64, error) { return 0, &ai.Error{Code: ai.Denied} }
	root.Get("/platform/ai-balance").OK().Is("status", "unavailable")
	app.AI.Balance = func(context.Context) (float64, error) { return 0, errors.New("KUNCI-RAHASIA") }
	if raw := string(root.Get("/platform/ai-balance").OK().Raw); strings.Contains(raw, "RAHASIA") {
		t.Fatal(raw)
	}
}
