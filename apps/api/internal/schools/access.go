// Package schools owns school profiles, memberships and invitations, and decides who may act for a school.
package schools

import (
	"context"
	"errors"
	"net/http"
	"slices"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
)

const (
	Admin    = "ADMIN"
	Operator = "OPERATOR"
	Teacher  = "TEACHER"

	// ConsentVersion changes when the school gains access to more member data, and members then agree again.
	ConsentVersion = "2.0"

	// DefaultSeats applies while a Super Admin has not set another limit.
	DefaultSeats = 20
)

var (
	errNoSchool     = httpx.Fail(http.StatusNotFound, "SCHOOL_NOT_FOUND", "Akun ini belum bergabung dengan sekolah.")
	errPlanRequired = httpx.Fail(http.StatusForbidden, "SCHOOL_PLAN_REQUIRED", "Paket sekolah harus aktif untuk membuka bagian ini.")
	errConsent      = httpx.Fail(http.StatusForbidden, "SCHOOL_CONSENT_REQUIRED", "Setujui kebijakan data sekolah untuk melanjutkan.")
)

// Member is the caller's live membership. The school always comes from here and never from the request.
type Member struct {
	ID       string
	SchoolID string
	Account  accounts.Account
	Role     string
	Timezone string
	Phase    string
	consent  string
}

func (m Member) Is(roles ...string) bool { return slices.Contains(roles, m.Role) }

// Rule describes who may call an operation. The zero value admits every consenting member of an active school.
type Rule struct {
	Roles     []string
	Grace     bool // Also during the seven days after the plan ends, for admins alone.
	AnyPhase  bool
	NoConsent bool
}

var (
	Members    = Rule{}
	Staff      = Rule{Roles: []string{Admin, Operator}}
	Admins     = Rule{Roles: []string{Admin}}
	Archive    = Rule{Roles: []string{Admin}, Grace: true}
	Evidence   = Rule{Roles: []string{Admin, Operator}, Grace: true}
	AdminsPaid = Rule{Roles: []string{Admin}, AnyPhase: true}
)

func (r Rule) check(m Member) error {
	if r.Roles != nil && !m.Is(r.Roles...) {
		return httpx.ErrForbidden
	}
	if !r.AnyPhase && m.Phase != billing.Active && (!r.Grace || m.Phase != billing.Grace || !m.Is(Admin)) {
		return errPlanRequired
	}
	if !r.NoConsent && m.consent != ConsentVersion {
		return errConsent
	}
	return nil
}

type Service struct {
	pool *pgxpool.Pool
	cfg  config.Config
	mail mail.Sender
	api  huma.API
	acc  *accounts.Service
	bill *billing.Service
}

func New(cfg config.Config, pool *pgxpool.Pool, sender mail.Sender, api huma.API, acc *accounts.Service, bill *billing.Service) *Service {
	return &Service{pool: pool, cfg: cfg, mail: sender, api: api, acc: acc, bill: bill}
}

const memberByAccount, memberByID = `m.account_id = $1`, `m.id = $1`

func findMember(ctx context.Context, q db.Q, a accounts.Account) (Member, error) {
	return loadMember(ctx, q, memberByAccount, a.ID)
}

func loadMember(ctx context.Context, q db.Q, by, id string) (m Member, err error) {
	err = q.QueryRow(ctx, `select a.id, a.email, a.name, a.timezone, m.id, m.school_id, m.role, m.consent_version, s.timezone, `+billing.PhaseSQL+`
		from memberships m join accounts a on a.id = m.account_id join schools s on s.id = m.school_id left join subscriptions sub on sub.school_id = s.id
		where `+by+` and m.ended_at is null`, id).Scan(&m.Account.ID, &m.Account.Email, &m.Account.Name, &m.Account.Timezone, &m.ID, &m.SchoolID, &m.Role, &m.consent, &m.Timezone, &m.Phase)
	if errors.Is(err, pgx.ErrNoRows) {
		return m, errNoSchool
	}
	return m, err
}

type ctxKey struct{}

// From returns the caller's membership. It is only valid behind Guard.
func From(ctx context.Context) Member {
	m, _ := ctx.Value(ctxKey{}).(Member)
	return m
}

// Guard admits callers that satisfy the rule. It runs after accounts.Require.
func (s *Service) Guard(rule Rule) httpx.Middleware {
	return func(ctx huma.Context, next func(huma.Context)) {
		m, err := findMember(ctx.Context(), s.pool, accounts.From(ctx.Context()))
		if err == nil {
			err = rule.check(m)
		}
		if err != nil {
			httpx.Reject(s.api, ctx, err)
			return
		}
		next(huma.WithValue(ctx, ctxKey{}, m))
	}
}

// Op describes a school operation for the callers admitted by rule.
func (s *Service) Op(id, method, path, summary string, rule Rule) huma.Operation {
	return httpx.Op(id, method, path, summary, s.acc.Require, s.Guard(rule))
}

// Acting loads a member who is not the caller, such as the teacher behind an attendance session, and applies the rule.
func Acting(ctx context.Context, q db.Q, membershipID string, rule Rule) (Member, error) {
	m, err := loadMember(ctx, q, memberByID, membershipID)
	if err != nil {
		return m, err
	}
	return m, rule.check(m)
}

// LockShared lets many readers and scanners run together while blocking changes to members, plan and timetable.
func LockShared(ctx context.Context, tx pgx.Tx, schoolID string) error {
	_, err := tx.Exec(ctx, `select 1 from schools where id = $1 for share`, schoolID)
	return err
}

func lockSchool(ctx context.Context, tx pgx.Tx, schoolID string) error {
	_, err := tx.Exec(ctx, `select 1 from schools where id = $1 for no key update`, schoolID)
	return err
}

// Change runs a mutation with the school locked. The rule is checked again inside the lock,
// because a request that finished meanwhile may have changed the caller's role or ended the membership.
func (s *Service) Change(ctx context.Context, rule Rule, fn func(pgx.Tx, Member) error) error {
	return s.locked(ctx, lockSchool, rule, fn)
}

// Share is Change for work that may run in parallel within one school.
func (s *Service) Share(ctx context.Context, rule Rule, fn func(pgx.Tx, Member) error) error {
	return s.locked(ctx, LockShared, rule, fn)
}

func (s *Service) locked(ctx context.Context, lock func(context.Context, pgx.Tx, string) error, rule Rule, fn func(pgx.Tx, Member) error) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if err := lock(ctx, tx, From(ctx).SchoolID); err != nil {
			return err
		}
		m, err := findMember(ctx, tx, accounts.From(ctx))
		if err != nil {
			return err
		}
		if m.ID != From(ctx).ID {
			return errNoSchool
		}
		if err := rule.check(m); err != nil {
			return err
		}
		return fn(tx, m)
	})
}

// Log records who changed school data. It joins the caller's transaction, so a failed change leaves no entry.
func Log(ctx context.Context, tx pgx.Tx, m Member, action string, targetID *string) error {
	_, err := tx.Exec(ctx, `insert into school_events (school_id, actor_id, action, target_id) values ($1, $2, $3, $4)`, m.SchoolID, m.Account.ID, action, targetID)
	return err
}

type Seats struct {
	Limit    int `json:"limit"`
	Used     int `json:"used"`
	Reserved int `json:"reserved" doc:"Undangan yang masih berlaku"`
}

func (s Seats) full() bool { return s.Used+s.Reserved >= s.Limit }

func seats(ctx context.Context, q db.Q, schoolID string) (n Seats, err error) {
	err = q.QueryRow(ctx, `select coalesce(seat_limit, $2),
		(select count(*) from memberships where school_id = $1 and ended_at is null),
		(select count(*) from invitations where school_id = $1 and claimed_at is null and revoked_at is null and expires_at > now())
		from schools where id = $1`, schoolID, DefaultSeats).Scan(&n.Limit, &n.Used, &n.Reserved)
	return n, err
}
