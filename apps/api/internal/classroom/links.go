package classroom

import (
	"context"
	"net/http"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

var (
	errDocument = httpx.Fail(http.StatusNotFound, "DOCUMENT_NOT_FOUND", "Dokumen tidak ditemukan.")
	errMaterial = httpx.Fail(http.StatusNotFound, "MATERIAL_NOT_FOUND", "Materi tidak ditemukan.")
)

// Links point from a lesson to what was used in it.
type Links struct {
	MaterialID  *string `json:"materialId" format:"uuid"`
	WorksheetID *string `json:"worksheetId" format:"uuid"`
	ExamID      *string `json:"examId" format:"uuid"`
}

func same(a, b *string) bool { return a == b || a != nil && b != nil && *a == *b }

// ownDocument accepts the link a row already has, even after the document is gone, and otherwise only the teacher's own.
func ownDocument(ctx context.Context, q db.Q, me string, id, old *string, kinds ...string) error {
	if id == nil || same(id, old) {
		return nil
	}
	var mine bool
	if err := q.QueryRow(ctx, `select exists (select 1 from documents where id = $1 and account_id = $2 and kind = any($3))`, id, me, kinds).Scan(&mine); err != nil {
		return err
	}
	if !mine {
		return errDocument
	}
	return nil
}

func (l Links) check(ctx context.Context, q db.Q, me string, old Links) error {
	if err := ownDocument(ctx, q, me, l.WorksheetID, old.WorksheetID, "worksheet"); err != nil {
		return err
	}
	if err := ownDocument(ctx, q, me, l.ExamID, old.ExamID, "exam"); err != nil {
		return err
	}
	if l.MaterialID == nil || same(l.MaterialID, old.MaterialID) {
		return nil
	}
	var mine bool
	if err := q.QueryRow(ctx, `select exists (select 1 from materials where id = $1 and account_id = $2)`, l.MaterialID, me).Scan(&mine); err != nil {
		return err
	}
	if !mine {
		return errMaterial
	}
	return nil
}
