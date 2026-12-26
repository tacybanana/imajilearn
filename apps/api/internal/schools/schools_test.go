package schools_test

import (
	"net/url"
	"strings"
	"sync"
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

func token(t *testing.T, link string) string {
	t.Helper()
	u, err := url.Parse(link)
	if err != nil || !strings.HasPrefix(u.Fragment, "undangan=") {
		t.Fatalf("bad link %q", link)
	}
	return strings.TrimPrefix(u.Fragment, "undangan=")
}

func claim(token string) map[string]any {
	return map[string]any{"token": token, "consentVersion": "2.0"}
}

func TestSchoolNeedsAPaidPlanAndAFreeNPSN(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.SignUp("Admin", "admin@example.test")
	admin.Get("/school").Fails(404, "SCHOOL_NOT_FOUND")
	admin.Post("/schools", apitest.SchoolBody("SD Uji", "12345678")).OK().Is("role", "ADMIN").Is("plan.phase", "unpaid").Is("seats.limit", 20)
	admin.Post("/schools", apitest.SchoolBody("SD Kedua", "")).Fails(409, "SCHOOL_MEMBERSHIP_EXISTS")
	admin.Get("/school/members").Fails(403, "SCHOOL_PLAN_REQUIRED")
	admin.Post("/school/invitations", map[string]any{"email": "guru@example.test", "role": "TEACHER", "sendEmail": false}).Fails(403, "SCHOOL_PLAN_REQUIRED")

	rival := app.SignUp("Pesaing", "rival@example.test")
	// A typed number keeps nobody out. Only a checked one does.
	app.Exec(`update schools set npsn_verified_at = now()`)
	rival.Post("/schools", apitest.SchoolBody("SD Palsu", "12345678")).Fails(422, "VALIDATION_FAILED").Is("error.fields.npsn", "NPSN ini sudah terverifikasi untuk sekolah lain. Minta undangan ke admin sekolah itu.")
	app.Exec(`update schools set npsn_verified_at = null`)

	invoice := admin.Post("/school/plan/invoices", nil).OK().Is("simulated", true).Str("id")
	admin.Post("/school/plan/invoices", nil).OK().Is("id", invoice)
	rival.Post("/invoices/"+invoice+"/simulated-payment", nil).Fails(404, "INVOICE_NOT_FOUND")
	admin.Get("/school").OK().Is("plan.phase", "unpaid")
	first := admin.Post("/invoices/"+invoice+"/simulated-payment", nil).OK().Str("paidAt")
	until := admin.Get("/school").OK().Is("plan.phase", "active").Str("plan.activeUntil")
	admin.Post("/invoices/"+invoice+"/simulated-payment", nil).OK().Is("paidAt", first)
	admin.Get("/school").OK().Is("plan.activeUntil", until)
	admin.Get("/school/members").OK().Is("items.0.email", "admin@example.test")
}

func TestPlanPhasesCloseAccess(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.PaidSchool("SD Uji", "admin@example.test")
	admin.Get("/plan").OK().Is("allowed", true).Is("school.name", "SD Uji").Is("personal.phase", "unpaid")
	app.Exec(`update subscriptions set active_until = now() - interval '1 day'`)
	admin.Get("/school").OK().Is("plan.phase", "grace")
	admin.Get("/school/members").Fails(403, "SCHOOL_PLAN_REQUIRED")
	admin.Get("/plan").OK().Is("allowed", false)
	app.Exec(`update subscriptions set active_until = now() - interval '8 days'`)
	admin.Get("/school").OK().Is("plan.phase", "ended")

	invoice := admin.Post("/school/plan/invoices", nil).OK().Str("id")
	admin.Post("/invoices/"+invoice+"/simulated-payment", nil).OK()
	admin.Get("/school/members").OK()
	if n := app.Count(`select count(*) from subscriptions where active_until between now() + interval '29 days' and now() + interval '31 days'`); n != 1 {
		t.Fatal("a renewal after the end must start from today")
	}
}

func TestInvitationFlow(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.PaidSchool("SD Uji", "admin@example.test")
	invite := map[string]any{"email": "Guru@Example.test", "role": "TEACHER", "sendEmail": true}
	sent := admin.Post("/school/invitations", invite).OK().Is("emailed", true).Is("invitation.email", "guru@example.test")
	old, id := token(t, sent.Str("link")), sent.Str("invitation.id")
	if link := app.Link("guru@example.test"); link.String() != sent.Str("link") || !strings.HasPrefix(link.String(), app.Config.GuruOrigin+"/gabung#") {
		t.Fatalf("mailed link %s", link)
	}
	admin.Post("/school/invitations", invite).Fails(409, "INVITATION_PENDING")
	admin.Get("/school").OK().Is("seats.used", 1).Is("seats.reserved", 1)

	fresh := token(t, admin.Post("/school/invitations/"+id+"/renewal", map[string]any{"sendEmail": false}).OK().Is("emailed", false).Str("link"))
	guru := app.SignUp("Guru", "guru@example.test")
	guru.Post("/invitations/preview", map[string]any{"token": old}).Fails(404, "INVITATION_INVALID")
	guru.Post("/invitations/preview", map[string]any{"token": fresh}).OK().Is("schoolName", "SD Uji").Is("role", "TEACHER")

	stranger := app.SignUp("Lain", "lain@example.test")
	for _, path := range []string{"/invitations/preview", "/invitations/claim"} {
		r := stranger.Post(path, func() map[string]any {
			if path == "/invitations/preview" {
				return map[string]any{"token": fresh}
			}
			return claim(fresh)
		}()).Fails(403, "INVITATION_EMAIL_MISMATCH")
		if strings.Contains(string(r.Raw), "SD Uji") || strings.Contains(string(r.Raw), "guru@example.test") {
			t.Fatalf("the refusal leaks the invitation: %s", r.Raw)
		}
	}
	app.Guru().Post("/invitations/claim", claim(fresh)).Fails(401, "UNAUTHENTICATED")
	guru.Post("/invitations/claim", map[string]any{"token": fresh, "consentVersion": "1.0"}).Fails(422, "VALIDATION_FAILED")
	guru.Post("/invitations/claim", claim(fresh)).OK().Is("role", "TEACHER")
	guru.Post("/invitations/claim", claim(fresh)).OK().Is("role", "TEACHER")
	guru.Get("/plan").OK().Is("allowed", true)
	guru.Get("/school/members").Fails(403, "FORBIDDEN")
	guru.Get("/school/plan").Fails(403, "FORBIDDEN")
	admin.Do("DELETE", "/school/invitations/"+id, nil).Fails(410, "INVITATION_USED")
	admin.Get("/school").OK().Is("seats.used", 2).Is("seats.reserved", 0)
}

func TestInvitationExpiryAndRevocation(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.PaidSchool("SD Uji", "admin@example.test")
	guru := app.SignUp("Guru", "guru@example.test")
	body := map[string]any{"email": "guru@example.test", "role": "TEACHER", "sendEmail": false}
	sent := admin.Post("/school/invitations", body).OK()
	app.Exec(`update invitations set expires_at = now() - interval '1 second'`)
	guru.Post("/invitations/claim", claim(token(t, sent.Str("link")))).Fails(410, "INVITATION_EXPIRED")
	admin.Get("/school").OK().Is("seats.reserved", 0)

	again := admin.Post("/school/invitations", body).OK()
	admin.Do("DELETE", "/school/invitations/"+again.Str("invitation.id"), nil).OK()
	admin.Do("DELETE", "/school/invitations/"+again.Str("invitation.id"), nil).OK()
	guru.Post("/invitations/claim", claim(token(t, again.Str("link")))).Fails(410, "INVITATION_REVOKED")
	admin.Post("/school/invitations/"+again.Str("invitation.id")+"/renewal", map[string]any{"sendEmail": false}).Fails(410, "INVITATION_REVOKED")
}

func TestSeatsAndConcurrentClaims(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.PaidSchool("SD Uji", "admin@example.test")
	app.Exec(`update schools set seat_limit = 3`)
	var links []string
	for _, email := range []string{"a@example.test", "b@example.test"} {
		links = append(links, token(t, admin.Post("/school/invitations", map[string]any{"email": email, "role": "TEACHER", "sendEmail": false}).OK().Str("link")))
	}
	admin.Post("/school/invitations", map[string]any{"email": "c@example.test", "role": "TEACHER", "sendEmail": false}).Fails(409, "SCHOOL_SEATS_FULL")

	a, b := app.SignUp("A", "a@example.test"), app.SignUp("B", "b@example.test")
	race := func(calls ...func() (*apitest.Response, error)) (codes []int) {
		var wg sync.WaitGroup
		codes = make([]int, len(calls))
		for i, call := range calls {
			wg.Go(func() {
				if r, err := call(); err == nil {
					codes[i] = r.Status
				}
			})
		}
		wg.Wait()
		return codes
	}
	same := func() (*apitest.Response, error) { return a.Try("POST", "/invitations/claim", claim(links[0])) }
	for _, code := range race(same, same, same) {
		if code != 200 {
			t.Fatalf("retrying a claim must be safe, got %d", code)
		}
	}
	if n := app.Count(`select count(*) from memberships where account_id = $1`, a.ID); n != 1 {
		t.Fatalf("%d memberships after concurrent claims", n)
	}

	// Lowering the limit keeps members but stops the reserved invitation.
	app.Exec(`update schools set seat_limit = 1`)
	b.Post("/invitations/claim", claim(links[1])).Fails(409, "SCHOOL_SEATS_FULL")
	a.Get("/school").OK().Is("seats.used", 2).Is("seats.limit", 1)
}

func TestTwoSchoolsStayApart(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	one, two := app.PaidSchool("SD Satu", "satu@example.test"), app.PaidSchool("SD Dua", "dua@example.test")
	guru := app.Join(one, "Guru", "guru@example.test", "TEACHER")
	member := guru.Get("/school").OK().Str("membershipId")
	inv := one.Post("/school/invitations", map[string]any{"email": "x@example.test", "role": "OPERATOR", "sendEmail": false}).OK().Str("invitation.id")

	two.Do("PATCH", "/school/members/"+member, map[string]any{"role": "ADMIN", "version": 1, "currentPassword": apitest.Password}).Fails(404, "MEMBER_NOT_FOUND")
	two.Do("DELETE", "/school/members/"+member, nil).Fails(404, "MEMBER_NOT_FOUND")
	two.Do("DELETE", "/school/invitations/"+inv, nil).Fails(404, "INVITATION_NOT_FOUND")
	if n := two.Get("/school/members").OK().Len("items"); n != 1 {
		t.Fatalf("school two sees %d members", n)
	}
	link := token(t, two.Post("/school/invitations", map[string]any{"email": "guru@example.test", "role": "TEACHER", "sendEmail": false}).OK().Str("link"))
	guru.Post("/invitations/claim", claim(link)).Fails(409, "SCHOOL_MEMBERSHIP_EXISTS")
}

func TestInvitationsEndWithTheRoleThatSentThem(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.PaidSchool("SD Uji", "admin@example.test")
	id := func(c *apitest.Client) string { return c.Get("/school").OK().Str("membershipId") }
	send := func(by *apitest.Client, email, role string) *apitest.Response {
		return by.Post("/school/invitations", map[string]any{"email": email, "role": role, "sendEmail": false, "currentPassword": apitest.Password}).OK()
	}
	status := func(email string) (v string) {
		if err := app.Pool.QueryRow(t.Context(), `select case when revoked_at is null then 'open' else 'revoked' end from invitations where email = $1`, email).Scan(&v); err != nil {
			t.Fatal(err)
		}
		return v
	}
	second := app.Join(admin, "Admin Dua", "dua@example.test", "ADMIN")
	back := app.SignUp("Admin Dua", "cadangan@example.test")
	way := token(t, send(second, "cadangan@example.test", "ADMIN").Str("link"))
	send(second, "guru-a@example.test", "TEACHER")
	kept := send(second, "guru-b@example.test", "TEACHER").Str("invitation.id")
	send(admin, "guru-c@example.test", "TEACHER")

	// An operator may still invite teachers, but not admins.
	admin.Do("PATCH", "/school/members/"+id(second), map[string]any{"role": "OPERATOR", "version": 1}).OK()
	if status("cadangan@example.test") != "revoked" || status("guru-a@example.test") != "open" {
		t.Fatal("the new role does not match the open invitations")
	}
	back.Post("/invitations/claim", claim(way)).Fails(410, "INVITATION_REVOKED")

	// Whoever renews an invitation answers for it from then on.
	admin.Post("/school/invitations/"+kept+"/renewal", map[string]any{"sendEmail": false}).OK()
	admin.Do("DELETE", "/school/members/"+id(second), nil).OK()
	if status("guru-a@example.test") != "revoked" || status("guru-b@example.test") != "open" || status("guru-c@example.test") != "open" {
		t.Fatal("removal touched the wrong invitations")
	}
}

func TestRolesAndLastAdmin(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.PaidSchool("SD Uji", "admin@example.test")
	operator := app.Join(admin, "Operator", "operator@example.test", "OPERATOR")
	guru := app.Join(admin, "Guru", "guru@example.test", "TEACHER")
	id := func(c *apitest.Client) string { return c.Get("/school").OK().Str("membershipId") }

	operator.Post("/school/invitations", map[string]any{"email": "z@example.test", "role": "ADMIN", "sendEmail": false}).Fails(403, "FORBIDDEN")
	operator.Do("DELETE", "/school/members/"+id(admin), nil).Fails(403, "FORBIDDEN")
	operator.Do("PATCH", "/school/members/"+id(guru), map[string]any{"role": "ADMIN", "version": 1}).Fails(403, "FORBIDDEN")
	operator.Get("/school/plan").Fails(403, "FORBIDDEN")
	admin.Do("DELETE", "/school/membership", nil).Fails(409, "LAST_ADMIN")
	admin.Do("PATCH", "/school/members/"+id(admin), map[string]any{"role": "TEACHER", "version": 1}).Fails(409, "LAST_ADMIN")
	admin.Do("PATCH", "/school/members/"+id(operator), map[string]any{"role": "ADMIN", "version": 9, "currentPassword": apitest.Password}).Fails(409, "VERSION_CONFLICT")
	app.Mail.Take()
	for _, password := range []string{"", "salah-sekali"} {
		admin.Do("PATCH", "/school/members/"+id(operator), map[string]any{"role": "ADMIN", "version": 1, "currentPassword": password}).Fails(422, "VALIDATION_FAILED")
		admin.Post("/school/invitations", map[string]any{"email": "z@example.test", "role": "ADMIN", "sendEmail": false, "currentPassword": password}).Fails(422, "VALIDATION_FAILED")
	}
	admin.Do("PATCH", "/school/members/"+id(operator), map[string]any{"role": "ADMIN", "version": 1, "currentPassword": apitest.Password}).OK().Is("role", "ADMIN")
	told := map[string]bool{}
	for _, m := range app.Mail.Take() {
		told[m.To] = strings.Contains(m.Subject, "Admin baru")
	}
	if len(told) != 2 || !told["admin@example.test"] || !told["operator@example.test"] {
		t.Fatalf("mail about the new admin went to %v", told)
	}
	admin.Do("DELETE", "/school/membership", nil).OK()
	admin.Get("/school").Fails(404, "SCHOOL_NOT_FOUND")

	operator.Do("DELETE", "/school/members/"+id(guru), nil).OK()
	guru.Get("/school").Fails(404, "SCHOOL_NOT_FOUND")
	guru.Get("/plan").OK().Is("allowed", false)
	if n := app.Count(`select count(*) from memberships where ended_at is not null`); n != 2 {
		t.Fatalf("ended memberships must stay on record, got %d", n)
	}
}

func TestProfileAndConsent(t *testing.T) {
	t.Parallel()
	app := apitest.New(t)
	admin := app.PaidSchool("SD Uji", "admin@example.test")
	body := apitest.SchoolBody("SD Uji Baru", "87654321")
	body["operatorSeesTeachers"], body["version"] = true, 1
	delete(body, "consentVersion")
	admin.Do("PUT", "/school", body).OK().Is("name", "SD Uji Baru").Is("version", 2)
	admin.Do("PUT", "/school", body).Fails(409, "VERSION_CONFLICT")

	app.Exec(`update memberships set consent_version = '1.0'`)
	admin.Get("/school").OK().Is("consentRequired", true)
	admin.Get("/school/members").Fails(403, "SCHOOL_CONSENT_REQUIRED")
	admin.Post("/school/consent", map[string]any{"consentVersion": "2.0"}).OK().Is("consentRequired", false)
	admin.Get("/school/members").OK()
}
