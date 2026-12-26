package db_test

import (
	"testing"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/testdb"
)

func TestMain(m *testing.M) { testdb.Main(m) }

func TestMigrateIsRepeatableAndDetectsEdits(t *testing.T) {
	pool := testdb.New(t)
	applied, err := db.Migrate(t.Context(), pool)
	if err != nil || len(applied) != 0 {
		t.Fatalf("second run applied %v, %v", applied, err)
	}
	if _, err := pool.Exec(t.Context(), `update schema_migrations set checksum = 'x' where name like '%0001%'`); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Migrate(t.Context(), pool); err == nil {
		t.Fatal("an edited migration was accepted")
	}
}
