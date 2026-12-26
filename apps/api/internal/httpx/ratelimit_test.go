package httpx_test

import (
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/testdb"
)

func TestMain(m *testing.M) { testdb.Main(m) }

func TestLimitCountsConcurrentAttempts(t *testing.T) {
	pool := testdb.New(t)
	var allowed atomic.Int32
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			if httpx.Limit(t.Context(), pool, "login", "a@example.test", 5, time.Minute) == nil {
				allowed.Add(1)
			}
		})
	}
	wg.Wait()
	if allowed.Load() != 5 {
		t.Fatalf("allowed %d attempts, want 5", allowed.Load())
	}
	if err := httpx.Limit(t.Context(), pool, "login", "b@example.test", 5, time.Minute); err != nil {
		t.Fatalf("another subject was limited: %v", err)
	}
}
