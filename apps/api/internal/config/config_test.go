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

func TestLoadProductionRejectsUnsafeOrigins(t *testing.T) {
	_, err := Load(env(map[string]string{
		"APP_ENV": "production", "SITE_ORIGIN": "http://a.id", "GURU_ORIGIN": "https://b.id/path", "SCHOOL_ORIGIN": "https://c.id",
	}))
	if err == nil {
		t.Fatal("expected an error")
	}
	for _, key := range []string{"DATABASE_URL", "SITE_ORIGIN", "GURU_ORIGIN", "PWA_ORIGIN"} {
		if !strings.Contains(err.Error(), key) {
			t.Errorf("error does not mention %s: %v", key, err)
		}
	}
	if strings.Contains(err.Error(), "SCHOOL_ORIGIN") {
		t.Errorf("valid origin was rejected: %v", err)
	}
}
