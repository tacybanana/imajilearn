// Package server composes the modules into one HTTP handler.
package server

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/classroom"
	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
	"github.com/tacybanana/imajilearn/apps/api/internal/official"
	"github.com/tacybanana/imajilearn/apps/api/internal/ops"
	"github.com/tacybanana/imajilearn/apps/api/internal/portal"
	"github.com/tacybanana/imajilearn/apps/api/internal/review"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
	"github.com/tacybanana/imajilearn/apps/api/internal/studio"
)

type Server struct {
	http.Handler
	api huma.API
	// Studio makes media in the background. Whoever serves the API also runs it.
	Studio *studio.Service
	// Sweep removes sessions, links and counters that expired.
	Sweep func(context.Context) error
}

// Deps are the outside services a test replaces.
type Deps struct {
	Pool *pgxpool.Pool
	Mail mail.Sender
	// AI is nil while it is switched off.
	AI *ai.Kit
}

type health struct {
	Status string `json:"status" enum:"ok"`
}

// New registers every route.
func New(cfg config.Config, d Deps) (*Server, error) {
	mux := http.NewServeMux()
	api := httpx.NewAPI(mux)

	huma.Register(api, httpx.Op("getHealth", http.MethodGet, "/health", "Kesiapan API dan database", httpx.Public),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[health], error) {
			if err := d.Pool.Ping(ctx); err != nil {
				return nil, err
			}
			return httpx.OK(health{Status: "ok"}), nil
		})

	acc := accounts.New(cfg, d.Pool, d.Mail, api)
	acc.Register()
	bill := billing.New(cfg, d.Pool, api, acc)
	bill.Register()
	sch := schools.New(cfg, d.Pool, d.Mail, api, acc, bill)
	sch.Register()
	official.New(d.Pool, api, sch).Register()
	review.New(d.Pool, api, sch).Register()
	classroom.New(d.Pool, api, acc, bill).Register()
	portal.New(cfg, d.Pool, api, acc, bill).Register()
	stu := studio.New(d.Pool, api, acc, bill, d.AI)
	stu.Register()
	ops.New(cfg, d.Pool, api, acc, d.AI, d.Mail).Register()

	h, err := httpx.Wrap(mux, cfg.Origins(), cfg.TrustProxy)
	if err != nil {
		return nil, err
	}
	return &Server{Handler: h, api: api, Studio: stu, Sweep: acc.Sweep}, nil
}

// Contract renders the OpenAPI document without a database.
func Contract() ([]byte, error) {
	s, err := New(config.Contract(), Deps{})
	if err != nil {
		return nil, err
	}
	return s.api.OpenAPI().YAML()
}
