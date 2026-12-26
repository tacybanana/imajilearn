package ai

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

// Generations per day while nobody set a limit. These numbers are provisional until the product owner decides (D-03).
const (
	DefaultTeacher = 20
	DefaultMember  = 20
	DefaultSchool  = 200
)

var (
	errPlan  = httpx.Fail(http.StatusForbidden, "PLAN_REQUIRED", "Aktifkan Paket Guru atau bergabung dengan sekolah yang paketnya aktif.")
	errLimit = httpx.Fail(http.StatusTooManyRequests, "AI_DAILY_LIMIT", "Batas pembuatan AI hari ini sudah tercapai. Coba lagi besok.")
)

// Reserve takes one generation from today's allowance and returns its number. The day changes at midnight in Jakarta for everyone.
// A teacher with a plan of their own uses that one, and otherwise the school pays.
func Reserve(ctx context.Context, tx pgx.Tx, accountID, feature string) (id string, err error) {
	var personal bool
	var schoolID *string
	if err := tx.QueryRow(ctx, `
		select exists (select 1 from subscriptions where account_id = $1 and active_until > now()),
			(select s.id from memberships m join schools s on s.id = m.school_id left join subscriptions sub on sub.school_id = s.id
				where m.account_id = $1 and m.ended_at is null and `+billing.PhaseSQL+` = $2)`, accountID, billing.Active).Scan(&personal, &schoolID); err != nil {
		return "", err
	}
	const used = `select count(*) from ai_units where not released and day = (now() at time zone 'Asia/Jakarta')::date and `
	within := func(limit int, where string, args ...any) error {
		var n int
		if err := tx.QueryRow(ctx, used+where, args...).Scan(&n); err != nil {
			return err
		}
		if n >= limit {
			return errLimit
		}
		return nil
	}
	switch {
	case personal:
		schoolID = nil
		// The row lock makes two requests at once count one after the other.
		if _, err := tx.Exec(ctx, `select 1 from accounts where id = $1 for no key update`, accountID); err != nil {
			return "", err
		}
		limit := DefaultTeacher
		if err := tx.QueryRow(ctx, `select coalesce((select ai_teacher_limit from platform_settings), $1)`, limit).Scan(&limit); err != nil {
			return "", err
		}
		err = within(limit, `account_id = $1 and school_id is null`, accountID)
	case schoolID != nil:
		var school, member int
		if err := tx.QueryRow(ctx, `select coalesce(ai_school_limit, $2), coalesce(ai_member_limit, $3) from schools where id = $1 for no key update`,
			schoolID, DefaultSchool, DefaultMember).Scan(&school, &member); err != nil {
			return "", err
		}
		if err = within(school, `school_id = $1`, schoolID); err == nil {
			err = within(member, `school_id = $1 and account_id = $2`, schoolID, accountID)
		}
	default:
		err = errPlan
	}
	if err != nil {
		return "", err
	}
	err = tx.QueryRow(ctx, `insert into ai_units (account_id, school_id, feature) values ($1, $2, $3) returning id`, accountID, schoolID, feature).Scan(&id)
	return id, err
}

// PaidRefunds is how many failed generations a day are given back to one account although a provider was already paid.
// Teachers can cause such failures, for example by archiving the material, so without a limit the allowance means nothing.
const PaidRefunds = 3

// Release gives a generation back when nothing came out of it.
func Release(ctx context.Context, q db.Q, unitID string) error {
	const paid = `exists (select 1 from ai_calls c where c.unit_id = u.id and (not c.failed or c.task is not null or c.tokens > 0))`
	_, err := q.Exec(ctx, `
		update ai_units set released = true where id = $1 and (
			not (select `+paid+` from ai_units u where u.id = $1)
			or (select count(*) from ai_units u where u.account_id = ai_units.account_id and u.day = ai_units.day and u.released and `+paid+`) < $2)`, unitID, PaidRefunds)
	return err
}

// Record keeps what a provider reported. A failure here must not undo work that is already paid for, so it only goes to the log.
func Record(ctx context.Context, q db.Q, unitID string, used []Usage, failed bool) {
	for _, u := range used {
		var task *string
		if u.Task != "" && u.Task != Sending {
			task = &u.Task
		}
		if _, err := q.Exec(context.WithoutCancel(ctx), `
			insert into ai_calls (unit_id, provider, model, task, tokens, credits, failed) values ($1, $2, $3, $4, $5, $6, $7)
			on conflict (task) do update set credits = coalesce(excluded.credits, ai_calls.credits), failed = excluded.failed`,
			unitID, u.Provider, u.Model, task, u.Tokens, u.Credits, failed); err != nil {
			slog.ErrorContext(ctx, "ai usage not recorded", "provider", u.Provider, "error", err)
		}
	}
}
