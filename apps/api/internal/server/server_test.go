package server_test

import (
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/server"
	"github.com/tacybanana/imajilearn/apps/api/internal/testdb"
)

func TestMain(m *testing.M) { testdb.Main(m) }

func TestContractIsCurrent(t *testing.T) {
	want, err := server.Contract()
	if err != nil {
		t.Fatal(err)
	}
	got, err := os.ReadFile("../../../../contracts/openapi.yaml")
	if err != nil || strings.ReplaceAll(string(got), "\r\n", "\n") != string(want) {
		t.Fatal("contracts/openapi.yaml is stale, run `npm run contract`")
	}
}

func TestHealthAndCrossOriginProtection(t *testing.T) {
	s, err := server.New(config.Contract(), server.Deps{Pool: testdb.New(t)})
	if err != nil {
		t.Fatal(err)
	}
	do := func(method, origin string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "http://localhost:3101/api/v1/health", nil)
		if origin != "" {
			r.Header.Set("Origin", origin)
			r.Header.Set("Sec-Fetch-Site", "cross-site")
		}
		w := httptest.NewRecorder()
		s.ServeHTTP(w, r)
		return w
	}
	if w := do("GET", ""); w.Code != http.StatusOK || w.Header().Get("X-Request-Id") == "" {
		t.Fatalf("health: %d %s", w.Code, w.Body)
	}
	if w := do("POST", "https://evil.example"); w.Code != http.StatusForbidden {
		t.Fatalf("cross-origin write: %d", w.Code)
	}
	if w := do("POST", "http://localhost:3102"); w.Code != http.StatusMethodNotAllowed {
		t.Fatalf("trusted origin: %d", w.Code)
	}
}
