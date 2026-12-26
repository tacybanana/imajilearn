// Package studio keeps a teacher's lesson material and turns it into media in the background.
package studio

import (
	"context"
	"net/http"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

type Service struct {
	pool *pgxpool.Pool
	api  huma.API
	acc  *accounts.Service
	bill *billing.Service
	kit  *ai.Kit
	// wake tells an idle worker about new work, so it does not wait for its next look at the queue.
	wake chan struct{}
	// generators fill documents, by kind.
	generators map[string]func(context.Context, *job) error
	pdfs       turns
}

// New takes a nil kit while AI is switched off. Material and finished media still work then.
func New(pool *pgxpool.Pool, api huma.API, acc *accounts.Service, bill *billing.Service, kit *ai.Kit) *Service {
	return &Service{pool: pool, api: api, acc: acc, bill: bill, kit: kit, wake: make(chan struct{}, 1), generators: map[string]func(context.Context, *job) error{}, pdfs: turns{held: map[string]chan struct{}{}}}
}

func (s *Service) Register() {
	s.registerMaterials()
	s.registerMedia()
	registerDocuments(s, exams)
	s.registerWorksheets()
	registerDocuments(s, lessonPlans)
}

// reading stays open after a plan ends, so a teacher never loses their own work.
func (s *Service) reading(id, path, summary string) huma.Operation {
	return httpx.Op(id, http.MethodGet, path, summary, s.acc.Require)
}

func (s *Service) writing(id, method, path, summary string) huma.Operation {
	return httpx.Op(id, method, path, summary, s.acc.Require, s.bill.RequireGuru)
}

func (s *Service) change(ctx context.Context, fn func(tx pgx.Tx, me string) error) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error { return fn(tx, accounts.From(ctx).ID) })
}

// oneLine trims what someone typed to a single line of at most limit characters.
func oneLine(value string, limit int) string {
	return strings.TrimSpace(cutRunes(strings.Join(strings.Fields(value), " "), limit))
}

func cutRunes(value string, limit int) string {
	r := []rune(value)
	return string(r[:min(len(r), limit)])
}

// cleanText keeps the lines of a longer text. PostgreSQL cannot store a zero character.
func cleanText(value string) string {
	return strings.TrimSpace(strings.ReplaceAll(value, "\x00", ""))
}
