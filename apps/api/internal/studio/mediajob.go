package studio

import (
	"context"
	"encoding/json"
	"errors"
	"sync"

	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/pdf"
)

// mediaJob is a job with the material it works from.
type mediaJob struct {
	*job
	materialID string
	pages      []int
	content    json.RawMessage
	work       json.RawMessage
	title      string
	text       string

	figures func() ([]pdf.Figure, error)
}

func (s *Service) takeMedia(ctx context.Context) (*job, error) {
	j := &job{s: s, table: "media"}
	m := &mediaJob{job: j}
	j.run, j.fail = m.generate, m.failed
	return j, s.pool.QueryRow(ctx, next("media", "material_id, pages, content, work"), lease).
		Scan(&j.id, &j.kind, &j.unit, &j.tries, &m.materialID, &m.pages, &m.content, &m.work)
}

func (j *mediaJob) failed(ctx context.Context, tx pgx.Tx, code string) (bool, error) {
	// What was finished before stays open, and only the new picture did not work out.
	tag, err := tx.Exec(ctx, `update media set status = case when generated_at is null then 'failed' else 'ready' end, redraws = greatest(redraws - 1, 0), error = $3, updated_at = now()
		where id = $1 and status = 'running' and tries = $2`, j.id, j.tries, code)
	if err != nil || tag.RowsAffected() == 0 {
		return false, err
	}
	_, err = tx.Exec(ctx, `update media_pictures set redraw = false where media_id = $1`, j.id)
	return true, err
}

func (j *mediaJob) generate(ctx context.Context) error {
	var archived bool
	if err := j.s.pool.QueryRow(ctx, `select title, archived from materials where id = $1`, j.materialID).Scan(&j.title, &archived); err != nil {
		return err
	}
	text, problem, err := sourceText(ctx, j.s.pool, j.materialID, j.pages)
	if err != nil {
		return err
	}
	if archived || problem != "" {
		return errors.New("material can no longer be used")
	}
	j.text = text
	j.figures = sync.OnceValues(func() ([]pdf.Figure, error) { return j.s.figuresOf(ctx, j.materialID, j.pages) })
	switch j.kind {
	case "reading":
		return lesson(ctx, j, readingRules, readingOf, joinReadings)
	case "slides":
		return lesson(ctx, j, slideRules, slidesOf, joinSlides)
	case "visual":
		return j.visual(ctx)
	case "song":
		return j.song(ctx)
	}
	return &ai.Error{Code: ai.Off}
}

// figuresOf finds the pictures of a PDF. Another file, or one that is gone, has none.
func (s *Service) figuresOf(ctx context.Context, materialID string, pages []int) ([]pdf.Figure, error) {
	var owner string
	var body []byte
	err := s.pool.QueryRow(ctx, `select m.account_id, f.body from material_files f join materials m on m.id = f.material_id where m.id = $1 and m.pages > 0`, materialID).Scan(&owner, &body)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	done, err := s.pdfs.take(ctx, owner)
	if err != nil {
		return nil, err
	}
	defer done()
	figures, err := pdf.Figures(ctx, body, pages)
	if errors.Is(err, pdf.ErrUnreadable) {
		// The text was readable, so the lesson goes on with drawings only.
		return nil, nil
	}
	return figures, err
}
