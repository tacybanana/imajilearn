package studio

import (
	"context"
	"sync"
)

// turns lets an account use one PDF instance at a time. The process only has two, so one teacher could keep everyone else waiting.
type turns struct {
	mu   sync.Mutex
	held map[string]chan struct{}
}

func (t *turns) take(ctx context.Context, account string) (release func(), err error) {
	for {
		t.mu.Lock()
		busy, taken := t.held[account]
		if !taken {
			done := make(chan struct{})
			t.held[account] = done
			t.mu.Unlock()
			return func() {
				t.mu.Lock()
				delete(t.held, account)
				t.mu.Unlock()
				close(done)
			}, nil
		}
		t.mu.Unlock()
		select {
		case <-busy:
		case <-ctx.Done():
			return nil, ctx.Err()
		}
	}
}
