package studio

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
)

func TestTurnsRunOneAtATimePerAccount(t *testing.T) {
	q := turns{held: map[string]chan struct{}{}}
	var inside atomic.Int32
	var group sync.WaitGroup
	for range 50 {
		group.Go(func() {
			release, err := q.take(t.Context(), "a")
			if err != nil || inside.Add(1) != 1 {
				t.Error("two turns at once", err)
			}
			inside.Add(-1)
			release()
		})
	}
	group.Wait()

	release, _ := q.take(t.Context(), "a")
	other, err := q.take(t.Context(), "b")
	if err != nil {
		t.Fatal(err)
	}
	other()
	gone, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := q.take(gone, "a"); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
	release()
	if len(q.held) != 0 {
		t.Fatal("a turn was kept")
	}
}
