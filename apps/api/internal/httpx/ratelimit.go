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

// GiveBack undoes one count of Limit. It suits limits that only failures should use up.
func GiveBack(ctx context.Context, q db.Q, scope, subject string) error {
	_, err := q.Exec(ctx, `update rate_limits set count = count - 1 where key = $1 and count > 0`, limitKey(scope, subject))
	return err
}

func ClearLimit(ctx context.Context, q db.Q, scope, subject string) error {
	_, err := q.Exec(ctx, `delete from rate_limits where key = $1`, limitKey(scope, subject))
	return err
}
