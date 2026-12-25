// Package server composes the modules into one HTTP handler.
package server

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/classroom"
	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
	"github.com/tacybanana/imajilearn/apps/api/internal/official"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
)

type Server struct {
	http.Handler
	api huma.API
}

// Deps are the outside services a test replaces.
type Deps struct {
	Pool *pgxpool.Pool
	Mail mail.Sender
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
	classroom.New(d.Pool, api, acc, bill).Register()

	h, err := httpx.Wrap(mux, cfg.Origins(), cfg.TrustProxy)
	if err != nil {
		return nil, err
	}
	return &Server{Handler: h, api: api}, nil
}

// Contract renders the OpenAPI document without a database.
func Contract() ([]byte, error) {
	s, err := New(config.Contract(), Deps{})
	if err != nil {
		return nil, err
	}
	return s.api.OpenAPI().YAML()
}
