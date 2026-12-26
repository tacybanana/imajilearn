package httpx

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"time"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
)

func limitKey(scope, subject string) string {
	sum := sha256.Sum256([]byte(subject)) // Subjects may be email addresses.
	return scope + ":" + hex.EncodeToString(sum[:])
}

// Limit counts one attempt and returns ErrTooMany once the window holds more than max attempts.
func Limit(ctx context.Context, q db.Q, scope, subject string, max int, window time.Duration) error {
	var count int
	err := q.QueryRow(ctx, `
		insert into rate_limits as r (key, count, window_ends) values ($1, 1, now() + $2::interval)
		on conflict (key) do update set
			count = case when r.window_ends <= now() then 1 else r.count + 1 end,
			window_ends = case when r.window_ends <= now() then now() + $2::interval else r.window_ends end
		returning count`, limitKey(scope, subject), window).Scan(&count)
	if err != nil {
		return err
	}
	if count > max {
		return ErrTooMany
	}
	return nil
}

// Exhausted returns ErrTooMany when a window is full, without counting an attempt. It suits limits that only count failures.
func Exhausted(ctx context.Context, q db.Q, scope, subject string, max int) error {
	var full bool
	err := q.QueryRow(ctx, `select exists (select 1 from rate_limits where key = $1 and window_ends > now() and count >= $2)`, limitKey(scope, subject), max).Scan(&full)
	if err == nil && full {
		err = ErrTooMany
	}
	return err
}

func ClearLimit(ctx context.Context, q db.Q, scope, subject string) error {
	_, err := q.Exec(ctx, `delete from rate_limits where key = $1`, limitKey(scope, subject))
	return err
}
