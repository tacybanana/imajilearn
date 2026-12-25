// Package server composes the modules into one HTTP handler.
package server

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

type Server struct {
	http.Handler
	api huma.API
}

type health struct {
	Status string `json:"status" enum:"ok"`
}

// New registers every route.
func New(cfg config.Config, pool *pgxpool.Pool) (*Server, error) {
	mux := http.NewServeMux()
	api := httpx.NewAPI(mux)

	huma.Register(api, httpx.Op("getHealth", http.MethodGet, "/health", "Kesiapan API dan database", httpx.Public),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[health], error) {
			if err := pool.Ping(ctx); err != nil {
				return nil, err
			}
			return httpx.OK(health{Status: "ok"}), nil
		})

	h, err := httpx.Wrap(mux, cfg.Origins(), cfg.TrustProxy)
	if err != nil {
		return nil, err
	}
	return &Server{Handler: h, api: api}, nil
}

// Contract renders the OpenAPI document without a database.
func Contract() ([]byte, error) {
	s, err := New(config.Contract(), nil)
	if err != nil {
		return nil, err
	}
	return s.api.OpenAPI().YAML()
}
