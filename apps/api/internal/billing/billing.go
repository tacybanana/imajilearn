// Package billing owns subscriptions and invoices, and answers whether a plan currently grants access.
package billing

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

const (
	Unpaid = "unpaid"
	Active = "active"
	Grace  = "grace"
	Ended  = "ended"

	// PhaseSQL reads the phase of a subscriptions row aliased "sub", including a missing one from a left join.
	PhaseSQL = `case when sub.active_until is null then 'unpaid' when sub.active_until > now() then 'active'
		when sub.active_until + interval '7 days' > now() then 'grace' else 'ended' end`

	periodDays = 30
)

type Invoice struct {
	ID         string     `json:"id" format:"uuid"`
	Status     string     `json:"status" enum:"pending,paid,cancelled"`
	Simulated  bool       `json:"simulated"`
	Amount     *int64     `json:"amount,omitempty" doc:"Rupiah. Kosong selama harga belum ditetapkan"`
	PeriodDays int        `json:"periodDays"`
	CreatedAt  time.Time  `json:"createdAt"`
	PaidAt     *time.Time `json:"paidAt,omitempty"`
}

type Plan struct {
	Phase       string     `json:"phase" enum:"unpaid,active,grace,ended"`
	ActiveUntil *time.Time `json:"activeUntil,omitempty"`
	GraceUntil  *time.Time `json:"graceUntil,omitempty" doc:"Batas unduh arsip setelah masa aktif"`
	Payments    string     `json:"payments" enum:"simulation,closed"`
	Invoices    []Invoice  `json:"invoices"`
}

type SchoolCover struct {
	Name  string `json:"name"`
	Phase string `json:"phase" enum:"unpaid,active,grace,ended"`
}

type GuruPlan struct {
	Allowed  bool         `json:"allowed" doc:"Paket pribadi atau sekolah sedang aktif"`
	Personal Plan         `json:"personal"`
	School   *SchoolCover `json:"school,omitempty"`
}

var (
	errPlanRequired = httpx.Fail(http.StatusForbidden, "PLAN_REQUIRED", "Aktifkan Paket Guru atau terima undangan sekolah untuk memakai fitur ini.")
	errClosed       = httpx.Fail(http.StatusServiceUnavailable, "PAYMENTS_CLOSED", "Pembayaran belum dibuka.")
	errInvoice      = httpx.Fail(http.StatusNotFound, "INVOICE_NOT_FOUND", "Tagihan tidak ditemukan.")
)

type Service struct {
	pool *pgxpool.Pool
	cfg  config.Config
	api  huma.API
	acc  *accounts.Service
}

func New(cfg config.Config, pool *pgxpool.Pool, api huma.API, acc *accounts.Service) *Service {
	return &Service{pool: pool, cfg: cfg, api: api, acc: acc}
}

// Plan reads one subscription. Exactly one of accountID and schoolID is set.
func (s *Service) Plan(ctx context.Context, accountID, schoolID *string) (Plan, error) {
	p := Plan{Phase: Unpaid, Payments: "closed", Invoices: []Invoice{}}
	if s.cfg.SimulatePayments {
		p.Payments = "simulation"
	}
	var id string
	err := s.pool.QueryRow(ctx, `select sub.id, sub.active_until, sub.active_until + interval '7 days', `+PhaseSQL+`
		from subscriptions sub where sub.account_id = $1 or sub.school_id = $2`, accountID, schoolID).
		Scan(&id, &p.ActiveUntil, &p.GraceUntil, &p.Phase)
	if errors.Is(err, pgx.ErrNoRows) {
		return p, nil
	}
	if err != nil {
		return p, err
	}
	rows, err := s.pool.Query(ctx, `select id, status, simulated, amount, period_days, created_at, paid_at
		from invoices where subscription_id = $1 order by created_at desc limit 50`, id)
	if err != nil {
		return p, err
	}
	p.Invoices, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Invoice])
	return p, err
}

// Checkout returns the open invoice of a subscription, or creates one, so repeated clicks never stack invoices.
func (s *Service) Checkout(ctx context.Context, actorID string, accountID, schoolID *string) (inv Invoice, err error) {
	if !s.cfg.SimulatePayments {
		return inv, errClosed
	}
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		var sub string
		// The no-op update returns the existing row and locks it against a parallel checkout.
		target := "account_id"
		if schoolID != nil {
			target = "school_id"
		}
		err := tx.QueryRow(ctx, `insert into subscriptions (account_id, school_id) values ($1, $2)
			on conflict (`+target+`) do update set created_at = subscriptions.created_at returning id`, accountID, schoolID).Scan(&sub)
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `insert into invoices (subscription_id, created_by, period_days, simulated) values ($1, $2, $3, true)
			on conflict (subscription_id) where status = 'pending' do nothing`, sub, actorID, periodDays); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `select id, status, simulated, amount, period_days, created_at, paid_at
			from invoices where subscription_id = $1 and status = 'pending'`, sub)
		if err != nil {
			return err
		}
		inv, err = pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Invoice])
		return err
	})
	return inv, err
}

// Confirm is the only way a plan becomes active. A repeated confirmation of the same invoice changes nothing.
func Confirm(ctx context.Context, tx pgx.Tx, invoiceID, providerRef string) error {
	var sub, status string
	var days int
	err := tx.QueryRow(ctx, `select subscription_id, status, period_days from invoices where id = $1 for update`, invoiceID).Scan(&sub, &status, &days)
	if errors.Is(err, pgx.ErrNoRows) {
		return errInvoice
	}
	if err != nil || status == "paid" {
		return err
	}
	if status != "pending" {
		return httpx.Fail(http.StatusConflict, "INVOICE_CLOSED", "Tagihan ini sudah ditutup. Buat tagihan baru.")
	}
	if _, err := tx.Exec(ctx, `update invoices set status = 'paid', paid_at = now(), provider_ref = $2 where id = $1`, invoiceID, providerRef); err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `update subscriptions set active_until = greatest(active_until, now()) + make_interval(days => $2) where id = $1`, sub, days)
	return err
}

// GuruCover reports whether an account may use Guru features through its own plan or its school.
func GuruCover(ctx context.Context, q db.Q, accountID string) (allowed bool, school *SchoolCover, err error) {
	var name, phase *string
	err = q.QueryRow(ctx, `
		select exists (select 1 from subscriptions where account_id = $1 and active_until > now()), m.name, m.phase
		from (select 1) one left join lateral (
			select s.name, `+PhaseSQL+` as phase from memberships m join schools s on s.id = m.school_id
			left join subscriptions sub on sub.school_id = s.id where m.account_id = $1 and m.ended_at is null
		) m on true`, accountID).Scan(&allowed, &name, &phase)
	if err != nil || name == nil {
		return allowed, nil, err
	}
	return allowed || *phase == Active, &SchoolCover{Name: *name, Phase: *phase}, nil
}

// RequireGuru guards the paid Guru features. It runs after accounts.Require.
// NeedGuru is the rule of RequireGuru for a handler where only some requests need a plan.
func NeedGuru(ctx context.Context, q db.Q, accountID string) error {
	allowed, _, err := GuruCover(ctx, q, accountID)
	if err == nil && !allowed {
		err = errPlanRequired
	}
	return err
}

func (s *Service) RequireGuru(ctx huma.Context, next func(huma.Context)) {
	if err := NeedGuru(ctx.Context(), s.pool, accounts.From(ctx.Context()).ID); err != nil {
		httpx.Reject(s.api, ctx, err)
		return
	}
	next(ctx)
}

func (s *Service) Register() {
	huma.Register(s.api, httpx.Op("getPlan", http.MethodGet, "/plan", "Paket Guru dan akses dari sekolah", s.acc.Require),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[GuruPlan], error) {
			me := accounts.From(ctx).ID
			personal, err := s.Plan(ctx, &me, nil)
			if err != nil {
				return nil, err
			}
			allowed, school, err := GuruCover(ctx, s.pool, me)
			if err != nil {
				return nil, err
			}
			return httpx.OK(GuruPlan{Allowed: allowed, Personal: personal, School: school}), nil
		})

	huma.Register(s.api, httpx.Op("checkoutPlan", http.MethodPost, "/plan/invoices", "Buat tagihan Paket Guru", s.acc.Require),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[Invoice], error) {
			me := accounts.From(ctx).ID
			inv, err := s.Checkout(ctx, me, &me, nil)
			if err != nil {
				return nil, err
			}
			return httpx.OK(inv), nil
		})

	type payInput struct {
		ID string `path:"id" format:"uuid"`
	}
	huma.Register(s.api, httpx.Op("simulatePayment", http.MethodPost, "/invoices/{id}/simulated-payment", "Tandai tagihan simulasi sebagai dibayar", s.acc.Require),
		func(ctx context.Context, in *payInput) (*httpx.Out[Invoice], error) {
			if !s.cfg.SimulatePayments {
				return nil, errClosed
			}
			var inv Invoice
			err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
				var mine bool
				if err := tx.QueryRow(ctx, `select exists (select 1 from invoices i join subscriptions sub on sub.id = i.subscription_id
					where i.id = $1 and i.simulated and (sub.account_id = $2 or exists (select 1 from memberships m
						where m.school_id = sub.school_id and m.account_id = $2 and m.role = 'ADMIN' and m.ended_at is null)))`,
					in.ID, accounts.From(ctx).ID).Scan(&mine); err != nil {
					return err
				}
				if !mine {
					return errInvoice
				}
				if err := Confirm(ctx, tx, in.ID, "simulation:"+in.ID); err != nil {
					return err
				}
				rows, err := tx.Query(ctx, `select id, status, simulated, amount, period_days, created_at, paid_at from invoices where id = $1`, in.ID)
				if err != nil {
					return err
				}
				inv, err = pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Invoice])
				return err
			})
			if err != nil {
				return nil, err
			}
			return httpx.OK(inv), nil
		})
}
