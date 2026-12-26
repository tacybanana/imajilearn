// Package ops is the console of the platform: limits, AI usage, income and the log of its own changes.
// It sees numbers and school names, and never lessons, students or private documents.
package ops

import (
	"context"
	"math"
	"net/http"
	"slices"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
)

// Everyone else gets the answer of an address that does not exist.
var errHidden = httpx.Fail(http.StatusNotFound, "NOT_FOUND", "Halaman tidak ditemukan.")

const schoolPage = 50

type Service struct {
	pool *pgxpool.Pool
	cfg  config.Config
	api  huma.API
	acc  *accounts.Service
	kit  *ai.Kit
	mail mail.Sender
}

func New(cfg config.Config, pool *pgxpool.Pool, api huma.API, acc *accounts.Service, kit *ai.Kit, sender mail.Sender) *Service {
	return &Service{pool: pool, cfg: cfg, api: api, acc: acc, kit: kit, mail: sender}
}

func (s *Service) guard(ctx huma.Context, next func(huma.Context)) {
	if !slices.Contains(s.cfg.PlatformAdmins, accounts.From(ctx.Context()).ID) {
		httpx.Reject(s.api, ctx, errHidden)
		return
	}
	next(ctx)
}

func (s *Service) op(id, method, path, summary string) huma.Operation {
	return httpx.Op(id, method, path, summary, s.acc.Require, s.guard)
}

type PlatformDefaults struct {
	Seats   int `json:"seats"`
	Teacher int `json:"teacher"`
	School  int `json:"school"`
	Member  int `json:"member"`
}

type PlatformSettings struct {
	AITeacherLimit  *int     `json:"aiTeacherLimit" doc:"Pembuatan AI per Guru mandiri per hari. Null memakai bawaan, nol menutup"`
	KieIDRPerCredit *float64 `json:"kieIdrPerCredit" doc:"Tarif untuk perkiraan biaya saja"`
	Version         int      `json:"version"`
}

type PlanCounts struct {
	Unpaid int `json:"unpaid"`
	Active int `json:"active"`
	Grace  int `json:"grace"`
	Ended  int `json:"ended"`
}

// ProviderUsage keeps what a provider reported apart from what is only estimated.
type ProviderUsage struct {
	Provider        string   `json:"provider"`
	Requests        int      `json:"requests"`
	Tokens          *int64   `json:"tokens" doc:"Null bila penyedia tidak melaporkannya"`
	Credits         *float64 `json:"credits" doc:"Null bila penyedia tidak melaporkannya"`
	CreditsReported int      `json:"creditsReported" doc:"Jumlah panggilan yang melaporkan kredit"`
	EstimatedIDR    *int64   `json:"estimatedIdr" doc:"Kredit dikali tarif perkiraan, bukan tagihan"`
}

type PlatformEvent struct {
	ID     int64          `json:"id"`
	At     time.Time      `json:"at"`
	Actor  string         `json:"actor"`
	School string         `json:"school" doc:"Kosong untuk pengaturan platform"`
	Action string         `json:"action" enum:"settings.updated,limits.updated,npsn.approved,npsn.rejected,npsn.revoked"`
	Before map[string]any `json:"before"`
	After  map[string]any `json:"after"`
}

type PlatformOverview struct {
	Income       int64            `json:"income" doc:"Rupiah dari pembayaran nyata yang terverifikasi bulan ini"`
	Payments     int              `json:"payments"`
	SchoolPlans  PlanCounts       `json:"schoolPlans"`
	TeacherPlans PlanCounts       `json:"teacherPlans"`
	Usage        []ProviderUsage  `json:"usage" doc:"Bulan ini menurut WIB"`
	Settings     PlatformSettings `json:"settings"`
	Defaults     PlatformDefaults `json:"defaults"`
	Events       []PlatformEvent  `json:"events"`
	GuruURL      string           `json:"guruUrl"`
}

type SchoolLimits struct {
	Seats     *int `json:"seats" doc:"Null memakai bawaan, nol menutup"`
	AISchool  *int `json:"aiSchool"`
	AIMember  *int `json:"aiMember"`
	Version   int  `json:"version"`
	UsedToday int  `json:"usedToday" doc:"Pembuatan AI hari ini menurut WIB"`
}

type PlatformSchool struct {
	ID          string       `json:"id" format:"uuid"`
	Name        string       `json:"name"`
	Members     int          `json:"members"`
	Phase       string       `json:"phase" enum:"unpaid,active,grace,ended"`
	ActiveUntil *time.Time   `json:"activeUntil"`
	Limits      SchoolLimits `json:"limits"`
	// NPSN is only shown once it was checked. Until then it is just something a school typed.
	NPSN string `json:"npsn" doc:"Kosong bila belum terverifikasi"`
}

// month starts at midnight in Jakarta.
const month = `(date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')`

func settings(ctx context.Context, q db.Q, lock string) (v PlatformSettings, err error) {
	err = q.QueryRow(ctx, `select ai_teacher_limit, kie_idr_per_credit::float8, version from platform_settings `+lock).Scan(&v.AITeacherLimit, &v.KieIDRPerCredit, &v.Version)
	return v, err
}

func planCounts(ctx context.Context, q db.Q, owner string) (n PlanCounts, err error) {
	err = q.QueryRow(ctx, `select count(*) filter (where phase = 'unpaid'), count(*) filter (where phase = 'active'), count(*) filter (where phase = 'grace'), count(*) filter (where phase = 'ended')
		from (select `+billing.PhaseSQL+` as phase from subscriptions sub where `+owner+` is not null) x`).Scan(&n.Unpaid, &n.Active, &n.Grace, &n.Ended)
	return n, err
}

func (s *Service) overview(ctx context.Context, q db.Q) (v PlatformOverview, err error) {
	v.GuruURL = s.cfg.GuruOrigin
	v.Defaults = PlatformDefaults{Seats: schools.DefaultSeats, Teacher: ai.DefaultTeacher, School: ai.DefaultSchool, Member: ai.DefaultMember}
	if err = q.QueryRow(ctx, `select coalesce(sum(amount), 0)::bigint, count(*) from invoices where status = 'paid' and not simulated and paid_at >= `+month).Scan(&v.Income, &v.Payments); err != nil {
		return v, err
	}
	if v.SchoolPlans, err = planCounts(ctx, q, "sub.school_id"); err != nil {
		return v, err
	}
	if v.TeacherPlans, err = planCounts(ctx, q, "sub.account_id"); err != nil {
		return v, err
	}
	if v.Settings, err = settings(ctx, q, ""); err != nil {
		return v, err
	}
	rows, err := q.Query(ctx, `select provider, count(*)::int, sum(tokens)::bigint, sum(credits)::float8, count(credits)::int, null::bigint
		from ai_calls where created_at >= `+month+` group by provider order by provider`)
	if err != nil {
		return v, err
	}
	if v.Usage, err = pgx.CollectRows(rows, pgx.RowToStructByPos[ProviderUsage]); err != nil {
		return v, err
	}
	for i := range v.Usage {
		if u := &v.Usage[i]; u.Provider == ai.KieName && u.Credits != nil && v.Settings.KieIDRPerCredit != nil {
			idr := int64(math.Round(*u.Credits * *v.Settings.KieIDRPerCredit))
			u.EstimatedIDR = &idr
		}
	}
	rows, err = q.Query(ctx, `select e.id, e.created_at, a.name, coalesce(s.name, ''), e.action, e.before, e.after
		from platform_events e join accounts a on a.id = e.actor_id left join schools s on s.id = e.school_id order by e.id desc limit 20`)
	if err != nil {
		return v, err
	}
	v.Events, err = pgx.CollectRows(rows, pgx.RowToStructByPos[PlatformEvent])
	return v, err
}

const schoolSQL = `select s.id, s.name, (select count(*)::int from memberships m where m.school_id = s.id and m.ended_at is null), ` + billing.PhaseSQL + `, sub.active_until,
		s.seat_limit, s.ai_school_limit, s.ai_member_limit, s.limits_version,
		(select count(*)::int from ai_units u where u.school_id = s.id and not u.released and u.day = (now() at time zone 'Asia/Jakarta')::date),
		case when s.npsn_verified_at is not null then s.npsn else '' end
	from schools s left join subscriptions sub on sub.school_id = s.id `

func scanSchool(row pgx.CollectableRow) (v PlatformSchool, err error) {
	l := &v.Limits
	err = row.Scan(&v.ID, &v.Name, &v.Members, &v.Phase, &v.ActiveUntil, &l.Seats, &l.AISchool, &l.AIMember, &l.Version, &l.UsedToday, &v.NPSN)
	return v, err
}

func note(ctx context.Context, tx pgx.Tx, actor string, school *string, action string, before, after map[string]any) error {
	_, err := tx.Exec(ctx, `insert into platform_events (actor_id, school_id, action, before, after) values ($1, $2, $3, $4, $5)`, actor, school, action, before, after)
	return err
}

type platformSchools struct {
	Items []PlatformSchool `json:"items"`
	Next  string           `json:"next" doc:"Kirim sebagai after untuk halaman berikutnya. Kosong bila habis"`
}

type ProviderBalance struct {
	Status  string   `json:"status" enum:"ready,unconfigured,unavailable"`
	Credits *float64 `json:"credits"`
}

func (s *Service) Register() {
	s.registerNPSN()
	huma.Register(s.api, s.op("getPlatform", http.MethodGet, "/platform", "Pendapatan, paket, dan pemakaian AI bulan ini"),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[PlatformOverview], error) {
			var v PlatformOverview
			err := accounts.Snapshot(ctx, s.pool, func(tx pgx.Tx, _ accounts.Account) (err error) {
				v, err = s.overview(ctx, tx)
				return err
			})
			return httpx.OK(v), err
		})

	type settingsInput struct {
		Body struct {
			AITeacherLimit  *int     `json:"aiTeacherLimit" minimum:"0" maximum:"1000000"`
			KieIDRPerCredit *float64 `json:"kieIdrPerCredit" minimum:"0" maximum:"1000000"`
			Version         int      `json:"version"`
		}
	}
	huma.Register(s.api, s.op("updatePlatformSettings", http.MethodPut, "/platform/settings", "Atur batas AI Guru mandiri dan tarif perkiraan"),
		func(ctx context.Context, in *settingsInput) (*httpx.Out[PlatformSettings], error) {
			var v PlatformSettings
			err := accounts.Change(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) error {
				old, err := settings(ctx, tx, "for update")
				if err != nil {
					return err
				}
				if old.Version != in.Body.Version {
					return httpx.ErrVersion
				}
				if _, err := tx.Exec(ctx, `update platform_settings set ai_teacher_limit = $1, kie_idr_per_credit = $2, version = version + 1`, in.Body.AITeacherLimit, in.Body.KieIDRPerCredit); err != nil {
					return err
				}
				if v, err = settings(ctx, tx, ""); err != nil {
					return err
				}
				values := func(x PlatformSettings) map[string]any {
					return map[string]any{"aiTeacherLimit": x.AITeacherLimit, "kieIdrPerCredit": x.KieIDRPerCredit}
				}
				return note(ctx, tx, me.ID, nil, "settings.updated", values(old), values(v))
			})
			return httpx.OK(v), err
		})

	type schoolsInput struct {
		After string `query:"after" format:"uuid"`
	}
	huma.Register(s.api, s.op("listPlatformSchools", http.MethodGet, "/platform/schools", "Paket dan batas per sekolah, tanpa isi sekolah"),
		func(ctx context.Context, in *schoolsInput) (*httpx.Out[platformSchools], error) {
			rows, err := s.pool.Query(ctx, schoolSQL+`where $1 = '' or (lower(s.name), s.id) > (select lower(name), id from schools where id::text = $1) order by lower(s.name), s.id limit $2`, in.After, schoolPage+1)
			if err != nil {
				return nil, err
			}
			v := platformSchools{}
			if v.Items, err = pgx.CollectRows(rows, scanSchool); err != nil {
				return nil, err
			}
			if len(v.Items) > schoolPage {
				v.Items = v.Items[:schoolPage]
				v.Next = v.Items[schoolPage-1].ID
			}
			return httpx.OK(v), nil
		})

	type limitsInput struct {
		ID   string `path:"id" format:"uuid"`
		Body struct {
			Seats    *int `json:"seats" minimum:"0" maximum:"1000000"`
			AISchool *int `json:"aiSchool" minimum:"0" maximum:"1000000"`
			AIMember *int `json:"aiMember" minimum:"0" maximum:"1000000"`
			Version  int  `json:"version"`
		}
	}
	huma.Register(s.api, s.op("updateSchoolLimits", http.MethodPut, "/platform/schools/{id}/limits", "Atur batas staf dan AI satu sekolah. Anggota yang ada tidak dikeluarkan"),
		func(ctx context.Context, in *limitsInput) (*httpx.Out[PlatformSchool], error) {
			var v PlatformSchool
			err := accounts.Change(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) error {
				load := func(lock string) (PlatformSchool, error) {
					rows, err := tx.Query(ctx, schoolSQL+`where s.id = $1 `+lock, in.ID)
					if err != nil {
						return PlatformSchool{}, err
					}
					v, err := pgx.CollectExactlyOneRow(rows, scanSchool)
					if err == pgx.ErrNoRows {
						err = errHidden
					}
					return v, err
				}
				// Invitations, claims and quotas lock the same row, so none of them runs on half of a change.
				old, err := load("for no key update of s")
				if err != nil {
					return err
				}
				if old.Limits.Version != in.Body.Version {
					return httpx.ErrVersion
				}
				if _, err := tx.Exec(ctx, `update schools set seat_limit = $2, ai_school_limit = $3, ai_member_limit = $4, limits_version = limits_version + 1 where id = $1`,
					in.ID, in.Body.Seats, in.Body.AISchool, in.Body.AIMember); err != nil {
					return err
				}
				if v, err = load(""); err != nil {
					return err
				}
				values := func(x SchoolLimits) map[string]any {
					return map[string]any{"seats": x.Seats, "aiSchool": x.AISchool, "aiMember": x.AIMember}
				}
				return note(ctx, tx, me.ID, &in.ID, "limits.updated", values(old.Limits), values(v.Limits))
			})
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.op("getAIBalance", http.MethodGet, "/platform/ai-balance", "Saldo kredit Kie.ai saat ini"),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[ProviderBalance], error) {
			if s.kit == nil || s.kit.Balance == nil {
				return httpx.OK(ProviderBalance{Status: "unconfigured"}), nil
			}
			credits, err := s.kit.Balance(ctx)
			if err != nil {
				return httpx.OK(ProviderBalance{Status: "unavailable"}), nil
			}
			return httpx.OK(ProviderBalance{Status: "ready", Credits: &credits}), nil
		})
}
