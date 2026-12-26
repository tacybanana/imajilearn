package ops_test

import (
	"os"
	"strings"
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/apitest"
)

var pdf = []byte("%PDF-1.7 surat keterangan")

// profile is the school as the settings page saves it.
func profile(c *apitest.Client, npsn string) *apitest.Response {
	s := c.Get("/school").OK()
	return c.Do("PUT", "/school", body{"name": s.Str("name"), "npsn": npsn, "timezone": "Asia/Jakarta", "academicYear": s.At("academicYear"), "semester": s.At("semester"), "operatorSeesTeachers": false, "version": s.At("version")})
}

func TestNPSNIsCheckedByAPerson(t *testing.T) {
	t.Parallel()
	app, root, school, id := open(t)
	send := func(c *apitest.Client, name string, file []byte) *apitest.Response {
		return c.Upload("/school/npsn-proof", nil, name, file)
	}
	decide := func(approve bool, reason string, at any) *apitest.Response {
		return root.Post("/platform/npsn-proofs/"+id+"/decision", body{"approve": approve, "reason": reason, "submittedAt": at})
	}
	school.Get("/school").OK().Is("npsnStatus", "missing")
	send(school, "bukti.pdf", pdf).Fails(409, "NPSN_MISSING")
	profile(school, "12345678").OK().Is("npsnStatus", "unverified")
	send(school, "bukti.pdf", []byte("<script>alert(1)</script>")).Fails(422, "VALIDATION_FAILED")

	app.Mail.Take()
	send(school, "bukti.pdf", pdf).OK().Is("npsnStatus", "pending")
	if m := app.Mail.Take(); len(m) != 1 || m[0].To != "platform@example.test" {
		t.Fatalf("the platform was told by %v", m)
	}
	first := root.Get("/platform/npsn-proofs").OK().Is("items.0.school", "SD Uji").Is("items.0.npsn", "12345678").Is("items.0.rival", "").At("items.0.submittedAt")
	if got := root.Get("/platform/npsn-proofs/" + id + "/file").OK(); string(got.Raw) != string(pdf) || !strings.HasPrefix(got.Header.Get("Content-Disposition"), "attachment") {
		t.Fatalf("%q %q", got.Raw, got.Header.Get("Content-Disposition"))
	}

	// Another file arrives while the first one is on screen.
	send(school, "bukti-baru.pdf", pdf).OK()
	decide(true, "", first).Fails(409, "VERSION_CONFLICT")
	second := root.Get("/platform/npsn-proofs").OK().At("items.0.submittedAt")
	decide(false, " ", second).Fails(422, "VALIDATION_FAILED")
	decide(false, "Surat tidak terbaca.", second).OK()
	school.Get("/school").OK().Is("npsnStatus", "rejected").Is("npsnReason", "Surat tidak terbaca.")
	root.Get("/platform/npsn-proofs/"+id+"/file").Fails(404, "NOT_FOUND")

	send(school, "bukti.pdf", pdf).OK().Is("npsnReason", "")
	decide(true, "", root.Get("/platform/npsn-proofs").OK().At("items.0.submittedAt")).OK()
	school.Get("/school").OK().Is("npsnStatus", "verified")
	send(school, "bukti.pdf", pdf).Fails(409, "NPSN_VERIFIED")
	if n := app.Count(`select count(*) from npsn_proofs where body is not null`); n != 0 {
		t.Fatal("the file outlived the decision")
	}
	root.Get("/platform/schools").OK().Is("items.0.npsn", "12345678")
	root.Get("/platform").OK().Is("events.0.action", "npsn.approved").Is("events.1.action", "npsn.rejected")

	// The proof was for this number only.
	profile(school, "12345678").OK().Is("npsnStatus", "verified")
	profile(school, "87654321").OK().Is("npsnStatus", "unverified")

	// So was the name.
	app.Exec(`update schools set npsn_verified_at = now()`)
	s := school.Get("/school").OK().Is("npsnStatus", "verified")
	school.Do("PUT", "/school", body{"name": "SD Lain", "npsn": "87654321", "timezone": "Asia/Jakarta", "academicYear": s.At("academicYear"), "semester": s.At("semester"), "operatorSeesTeachers": false, "version": s.At("version")}).OK().Is("npsnStatus", "unverified")
}

func TestRefusalsAreForAdminsOnly(t *testing.T) {
	t.Parallel()
	app, _, school, id := open(t)
	guru := app.Join(school, "Guru", "guru@example.test", "TEACHER")
	profile(school, "12345678").OK()
	school.Upload("/school/npsn-proof", nil, "bukti.pdf", pdf).OK()
	app.Exec(`update npsn_proofs set status = 'rejected', reason = 'Nama tidak cocok.', body = null where school_id = $1`, id)
	school.Get("/school").OK().Is("npsnReason", "Nama tidak cocok.")
	guru.Get("/school").OK().Is("npsnStatus", "rejected").Is("npsnReason", "")
}

func TestUploadsLeaveNoFilesBehind(t *testing.T) {
	folder := t.TempDir()
	for _, name := range []string{"TMP", "TEMP", "TMPDIR"} {
		t.Setenv(name, folder)
	}
	_, _, school, _ := open(t)
	profile(school, "12345678").OK()
	school.Upload("/school/npsn-proof", nil, "bukti.pdf", append(pdf, make([]byte, 1<<20)...)).OK()
	school.Upload("/materials", map[string]string{"id": "00000000-0000-4000-8000-000000000001", "title": "Air"}, "air.txt", []byte(strings.Repeat("Air mengalir. ", 2000))).OK()
	left, err := os.ReadDir(folder)
	for _, f := range left {
		if strings.HasPrefix(f.Name(), "multipart-") {
			t.Errorf("%s was left behind", f.Name())
		}
	}
	if err != nil {
		t.Fatal(err)
	}
}

func TestTwoSchoolsWithOneNPSN(t *testing.T) {
	t.Parallel()
	app, root, school, id := open(t)
	rival := app.PaidSchool("SD Asli", "asli@example.test")
	rivalID := rival.Get("/school").Str("id")
	for _, c := range []*apitest.Client{school, rival} {
		profile(c, "12345678").OK()
		c.Upload("/school/npsn-proof", nil, "bukti.pdf", pdf).OK()
	}
	approve := func(id string) *apitest.Response {
		at := ""
		if err := app.Pool.QueryRow(t.Context(), `select to_char(submitted_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') from npsn_proofs where school_id = $1`, id).Scan(&at); err != nil {
			t.Fatal(err)
		}
		return root.Post("/platform/npsn-proofs/"+id+"/decision", body{"approve": true, "submittedAt": at})
	}
	approve(id).OK()
	root.Get("/platform/npsn-proofs").OK().Is("items.0.school", "SD Asli").Is("items.0.rival", "SD Uji")
	approve(rivalID).Fails(409, "NPSN_TAKEN")
	// A dispute: the platform takes the number back and gives it to the other school.
	root.Do("DELETE", "/platform/schools/"+id+"/npsn-verification", nil).OK()
	root.Do("DELETE", "/platform/schools/"+id+"/npsn-verification", nil).Fails(409, "VERSION_CONFLICT")
	approve(rivalID).OK()
	school.Get("/school").OK().Is("npsnStatus", "unverified")
	school.Upload("/school/npsn-proof", nil, "bukti.pdf", pdf).Fails(422, "VALIDATION_FAILED")

	for _, c := range []*apitest.Client{school, app.Join(rival, "Guru", "guru@example.test", "TEACHER")} {
		c.Get("/platform/npsn-proofs").Fails(404, "NOT_FOUND")
		c.Get("/platform/npsn-proofs/"+id+"/file").Fails(404, "NOT_FOUND")
		c.Do("DELETE", "/platform/schools/"+rivalID+"/npsn-verification", nil).Fails(404, "NOT_FOUND")
	}
	guru := app.Join(rival, "Guru Dua", "dua@example.test", "OPERATOR")
	guru.Upload("/school/npsn-proof", nil, "bukti.pdf", pdf).Fails(403, "FORBIDDEN")
}
