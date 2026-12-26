package accounts

import (
	"context"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/testdb"
)

// A sign-in that checked the old password meets a reset that is about to finish.
func TestASignInCannotOutliveAReset(t *testing.T) {
	t.Parallel()
	ctx, pool := t.Context(), testdb.New(t)
	s := &Service{pool: pool}
	var id string
	if err := pool.QueryRow(ctx, `insert into accounts (email, name, password_hash) values ('a@example.test', 'A', 'lama') returning id`).Scan(&id); err != nil {
		t.Fatal(err)
	}
	signIn := func(p proof) error {
		return pgx.BeginFunc(context.WithoutCancel(ctx), pool, func(tx pgx.Tx) error {
			if err := p.hold(ctx, tx); err != nil {
				return err
			}
			_, err := s.startSession(ctx, tx, p.accountID)
			return err
		})
	}
	late := make(chan error, 1)
	err := pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if err := replacePassword(ctx, tx, id, "baru"); err != nil {
			return err
		}
		go func() { late <- signIn(proof{id, "lama"}) }()
		select {
		case err := <-late:
			t.Errorf("the sign-in did not wait for the reset: %v", err)
		case <-time.After(300 * time.Millisecond):
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if err := <-late; err != errCredentials {
		t.Fatalf("the old password still signs in: %v", err)
	}
	if err := signIn(proof{id, "baru"}); err != nil {
		t.Fatal(err)
	}
}
