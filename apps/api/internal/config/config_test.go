package config

import (
	"strings"
	"testing"
)

func env(m map[string]string) func(string) string { return func(k string) string { return m[k] } }

func TestLoadDevelopmentDefaults(t *testing.T) {
	c, err := Load(env(map[string]string{"DATABASE_URL": "postgres://x"}))
	if err != nil || c.Production || c.GuruOrigin != "http://localhost:3101" {
		t.Fatalf("got %+v, %v", c, err)
	}
}

func TestLoadAI(t *testing.T) {
	base := map[string]string{"DATABASE_URL": "postgres://x", "AI": "live", "AI_TEXT_BASE_URL": "https://ai.example/v1", "AI_TEXT_API_KEY": "k", "AI_TEXT_MODEL": "m",
		"AI_SONG_BASE_URL": "https://song.example/v1/", "AI_SONG_API_KEY": "s", "AI_SONG_MODEL": "lagu"}
	c, err := Load(env(base))
	if err != nil || c.AI.Text[""][0].BaseURL != "https://ai.example/v1/" || c.AI.Text["song"][0].Model != "lagu" || len(c.AI.Text) != 2 {
		t.Fatalf("got %+v, %v", c.AI, err)
	}
	for _, change := range []map[string]string{{"AI_TEXT_MODEL": ""}, {"AI_TEXT_BASE_URL": "http://ai.example"}, {"AI_TEXT_BASE_URL": "https://a:b@ai.example"}, {"AI": "fixture", "APP_ENV": "production"}, {"CLOUDFLARE_API_TOKEN": "t"}} {
		broken := map[string]string{}
		for k, v := range base {
			broken[k] = v
		}
		for k, v := range change {
			broken[k] = v
		}
		if _, err := Load(env(broken)); err == nil {
			t.Errorf("accepted %v", change)
		}
	}
}

func TestOnlyOneSuperAdmin(t *testing.T) {
	const one, two = "00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"
	if c, err := Load(env(map[string]string{"DATABASE_URL": "postgres://x", "PLATFORM_ADMIN_IDS": one})); err != nil || len(c.PlatformAdmins) != 1 {
		t.Fatalf("%v, %v", c.PlatformAdmins, err)
	}
	if _, err := Load(env(map[string]string{"DATABASE_URL": "postgres://x", "PLATFORM_ADMIN_IDS": one + "," + two})); err == nil || !strings.Contains(err.Error(), "PLATFORM_ADMIN_IDS") {
		t.Fatalf("two Super Admins were accepted: %v", err)
	}
}

func TestLoadProductionRejectsUnsafeOrigins(t *testing.T) {
	_, err := Load(env(map[string]string{
		"APP_ENV": "production", "SITE_ORIGIN": "http://a.id", "GURU_ORIGIN": "https://b.id/path", "SCHOOL_ORIGIN": "https://c.id", "PLATFORM_ADMIN_IDS": "bukan-id",
	}))
	if err == nil {
		t.Fatal("expected an error")
	}
	for _, key := range []string{"DATABASE_URL", "SITE_ORIGIN", "GURU_ORIGIN", "PWA_ORIGIN", "TRUST_PROXY", "STUDENT_PIN_SECRET", "PLATFORM_ADMIN_IDS"} {
		if !strings.Contains(err.Error(), key) {
			t.Errorf("error does not mention %s: %v", key, err)
		}
	}
	if strings.Contains(err.Error(), "SCHOOL_ORIGIN") {
		t.Errorf("valid origin was rejected: %v", err)
	}
}
