// Package db opens PostgreSQL and applies the embedded forward migrations.
package db

import (
	"context"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed migrations/*.sql
var migrations embed.FS

// Q is satisfied by both a pool and a transaction, so a store function can join its caller's transaction.
type Q interface {
	Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
	Query(context.Context, string, ...any) (pgx.Rows, error)
	QueryRow(context.Context, string, ...any) pgx.Row
}

func Open(ctx context.Context, url string) (*pgxpool.Pool, error) {
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		// pgx includes the connection string in parse errors, which may carry the password.
		return nil, errors.New("DATABASE_URL tidak valid")
	}
	cfg.MaxConnIdleTime = 5 * time.Minute
	cfg.ConnConfig.RuntimeParams["timezone"] = "UTC"
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("ping database: %w", err)
	}
	return pool, nil
}

const migrationLock int64 = 7_201_734_551

// Migrate applies pending migrations in name order and returns the applied names.
func Migrate(ctx context.Context, pool *pgxpool.Pool) (applied []string, err error) {
	err = pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `select pg_advisory_xact_lock($1)`, migrationLock); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `create table if not exists schema_migrations (
			name text primary key, checksum text not null, applied_at timestamptz not null default now())`); err != nil {
			return err
		}
		names, err := fs.Glob(migrations, "migrations/*.sql")
		if err != nil {
			return err
		}
		for _, name := range names {
			ok, err := apply(ctx, tx, name)
			if err != nil {
				return fmt.Errorf("migration %s: %w", name, err)
			}
			if ok {
				applied = append(applied, name)
			}
		}
		return nil
	})
	return applied, err
}

func apply(ctx context.Context, tx pgx.Tx, name string) (bool, error) {
	sql, err := migrations.ReadFile(name)
	if err != nil {
		return false, err
	}
	sum := sha256.Sum256(sql)
	checksum := hex.EncodeToString(sum[:])
	var known string
	err = tx.QueryRow(ctx, `select checksum from schema_migrations where name = $1`, name).Scan(&known)
	if err == nil {
		if known != checksum {
			return false, errors.New("file changed after it was applied")
		}
		return false, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return false, err
	}
	if _, err := tx.Exec(ctx, string(sql)); err != nil {
		return false, err
	}
	_, err = tx.Exec(ctx, `insert into schema_migrations (name, checksum) values ($1, $2)`, name, checksum)
	return true, err
}

// IsUnique reports whether err violates the named unique constraint or index.
func IsUnique(err error, constraint string) bool {
	var pg *pgconn.PgError
	return errors.As(err, &pg) && pg.Code == "23505" && pg.ConstraintName == constraint
}

// IsForeignKey reports whether err comes from a row that is still referenced or a reference that is gone.
func IsForeignKey(err error) bool {
	var pg *pgconn.PgError
	return errors.As(err, &pg) && pg.Code == "23503"
}

// IsInvalidText reports a value that does not have the form of its column type, such as a broken UUID.
func IsInvalidText(err error) bool {
	var e *pgconn.PgError
	return errors.As(err, &e) && e.Code == "22P02"
}
