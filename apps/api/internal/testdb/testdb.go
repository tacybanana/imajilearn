// Package testdb gives each test its own migrated PostgreSQL database.
package testdb

import (
	"context"
	"crypto/rand"
	"fmt"
	"net/url"
	"os"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
)

const defaultURL = "postgres://imajilearn_test@127.0.0.1:55441/postgres"

var (
	once     sync.Once
	template string
	setupErr error
)

func adminURL() (*url.URL, error) {
	raw := os.Getenv("TEST_DATABASE_URL")
	if raw == "" {
		raw = defaultURL
	}
	u, err := url.Parse(raw)
	if err != nil {
		return nil, err
	}
	// These helpers create and drop databases, so a mistyped remote URL must never be accepted.
	if h := u.Hostname(); h != "127.0.0.1" && h != "localhost" && h != "::1" {
		return nil, fmt.Errorf("test database host %q is not loopback", h)
	}
	return u, nil
}

func admin(ctx context.Context, sql string) error {
	u, err := adminURL()
	if err != nil {
		return err
	}
	conn, err := pgx.Connect(ctx, u.String())
	if err != nil {
		return err
	}
	defer conn.Close(ctx)
	_, err = conn.Exec(ctx, sql)
	return err
}

func open(ctx context.Context, name string) (*pgxpool.Pool, error) {
	u, err := adminURL()
	if err != nil {
		return nil, err
	}
	u.Path = "/" + name
	// Packages run in parallel against one small cluster, so no single test may take many connections.
	q := u.Query()
	q.Set("pool_max_conns", "6")
	u.RawQuery = q.Encode()
	return db.Open(ctx, u.String())
}

// Main runs the package tests and then drops the migrated template database.
func Main(m *testing.M) {
	code := m.Run()
	if template != "" {
		_ = admin(context.Background(), "drop database if exists "+template+" with (force)")
	}
	os.Exit(code)
}

func setup(ctx context.Context) error {
	name := "il_tpl_" + randomName()
	if err := admin(ctx, "create database "+name); err != nil {
		return fmt.Errorf("test PostgreSQL is unavailable, run `npm run testdb`: %w", err)
	}
	template = name
	pool, err := open(ctx, name)
	if err != nil {
		return err
	}
	defer pool.Close()
	_, err = db.Migrate(ctx, pool)
	return err
}

// New returns a pool on a fresh copy of the migrated schema. Packages using it must call Main from TestMain.
func New(t testing.TB) *pgxpool.Pool {
	t.Helper()
	ctx := context.Background()
	once.Do(func() { setupErr = setup(ctx) })
	if setupErr != nil {
		t.Fatal(setupErr)
	}
	name := "il_test_" + randomName()
	if err := admin(ctx, "create database "+name+" template "+template); err != nil {
		t.Fatal(err)
	}
	pool, err := open(ctx, name)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		pool.Close()
		if err := admin(ctx, "drop database if exists "+name+" with (force)"); err != nil {
			t.Errorf("drop %s: %v", name, err)
		}
	})
	return pool
}

func randomName() string {
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%x", b)
}
