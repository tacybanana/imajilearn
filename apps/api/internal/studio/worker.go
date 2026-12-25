package studio

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/pdf"
)

const (
	// lease is how long a job may stay silent before another worker takes it over.
	lease    = 5 * time.Minute
	maxTries = 8
	workers  = 4
)

// errLost stops a worker whose job was taken over, deleted or archived in the meantime.
var errLost = errors.New("studio: job lost")

// job is one row of media while a worker holds it. The number of tries is its fence: a worker that comes back
// after its lease ran out finds a higher number and can no longer write.
type job struct {
	s          *Service
	id         string
	materialID string
	kind       string
	pages      []int
	unit       string
	tries      int
	content    json.RawMessage
	work       json.RawMessage
	title      string
	text       string

	figures func() ([]pdf.Figure, error)
}

// Run works on the queue until the context ends.
func (s *Service) Run(ctx context.Context) {
	if s.kit == nil {
		return
	}
	var group sync.WaitGroup
	for range workers {
		group.Go(func() {
			for ctx.Err() == nil {
				worked, err := s.Work(ctx)
				if err != nil && ctx.Err() == nil {
					slog.ErrorContext(ctx, "studio worker", "error", err)
				}
				if worked && err == nil {
					continue
				}
				select {
				case <-ctx.Done():
				case <-s.wake:
				case <-time.After(3 * time.Second):
				}
			}
		})
	}
	group.Wait()
}

// Work takes one job from the queue and brings it as far as it gets. It reports whether there was one.
func (s *Service) Work(ctx context.Context) (bool, error) {
	j := &job{s: s}
	err := s.pool.QueryRow(ctx, `
		update media set status = 'running', tries = tries + 1, run_after = now() + $1::interval where id = (
			select id from media where status in ('queued', 'running') and run_after <= now() order by run_after for update skip locked limit 1)
		returning id, material_id, kind, pages, unit_id, tries, content, work`, lease).
		Scan(&j.id, &j.materialID, &j.kind, &j.pages, &j.unit, &j.tries, &j.content, &j.work)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	err = j.hold(ctx, j.run)
	switch wait := ai.WaitOf(err); {
	case err == nil, errors.Is(err, errLost):
		return true, nil
	case ai.CodeOf(err) == ai.Pending:
		// Waiting for an order is not a failed try, and other jobs can use this worker meanwhile.
		return true, j.put(ctx, `status = 'queued', tries = tries - 1, run_after = now() + $3::interval`, wait)
	case ctx.Err() != nil:
		// The process is stopping. The job goes back at once instead of waiting for its lease.
		return true, j.put(context.WithoutCancel(ctx), `status = 'queued', tries = tries - 1, run_after = now()`)
	case wait > 0 && j.tries < maxTries:
		return true, j.put(ctx, `status = 'queued', run_after = now() + $3::interval`, wait*time.Duration(j.tries))
	}
	code := ai.CodeOf(err)
	if code == "" {
		slog.ErrorContext(ctx, "studio job failed", "media", j.id, "kind", j.kind, "error", err)
		code = interrupted
	}
	return true, pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		// What was finished before stays open, and only the new picture did not work out.
		tag, err := tx.Exec(ctx, `update media set status = case when generated_at is null then 'failed' else 'ready' end, redraws = greatest(redraws - 1, 0), error = $3, updated_at = now()
			where id = $1 and status = 'running' and tries = $2`, j.id, j.tries, code)
		if err != nil || tag.RowsAffected() == 0 {
			return err
		}
		if _, err := tx.Exec(ctx, `update media_pictures set redraw = false where media_id = $1`, j.id); err != nil {
			return err
		}
		return ai.Release(ctx, tx, j.unit)
	})
}

// hold keeps the lease alive while the job runs, and stops the job once someone else owns it.
func (j *job) hold(parent context.Context, run func(context.Context) error) error {
	ctx, cancel := context.WithCancelCause(parent)
	defer cancel(nil)
	go func() {
		beat := time.NewTicker(lease / 5)
		defer beat.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-beat.C:
				if err := j.put(ctx, `run_after = now() + $3::interval`, lease); errors.Is(err, errLost) {
					cancel(errLost)
				}
			}
		}
	}()
	err := run(ctx)
	if context.Cause(ctx) == errLost {
		return errLost
	}
	return err
}

// put changes the row only while this worker still holds it. Arguments start at $3.
func (j *job) put(ctx context.Context, set string, args ...any) error {
	tag, err := j.s.pool.Exec(ctx, `update media set `+set+` where id = $1 and status = 'running' and tries = $2`, append([]any{j.id, j.tries}, args...)...)
	if err == nil && tag.RowsAffected() == 0 {
		err = errLost
	}
	return err
}

func (j *job) run(ctx context.Context) error {
	if j.tries > maxTries {
		return errors.New("too many tries")
	}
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
	j.figures = sync.OnceValues(func() ([]pdf.Figure, error) { return j.findFigures(ctx) })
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

func (j *job) findFigures(ctx context.Context) ([]pdf.Figure, error) {
	var body []byte
	err := j.s.pool.QueryRow(ctx, `select f.body from material_files f join materials m on m.id = f.material_id where m.id = $1 and m.pages > 0`, j.materialID).Scan(&body)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	figures, err := pdf.Figures(ctx, body, j.pages)
	if errors.Is(err, pdf.ErrUnreadable) {
		// The text was readable, so the lesson goes on with drawings only.
		return nil, nil
	}
	return figures, err
}

// ask sends one request and repeats it with a correction while the answer breaks the rules.
func ask[T any](ctx context.Context, j *job, r ai.Request, check func(json.RawMessage) (T, string)) (T, error) {
	var none T
	rules := r.System
	for try := 1; ; try++ {
		raw, used, err := j.s.kit.Writer.Write(ctx, r)
		ai.Record(ctx, j.s.pool, j.unit, used, err != nil)
		problem := "Jawaban sebelumnya bukan satu objek JSON yang utuh."
		if err == nil {
			var v T
			if v, problem = check(raw); problem == "" {
				return v, nil
			}
			err = &ai.Error{Code: ai.Invalid}
		}
		if ai.CodeOf(err) != ai.Invalid || try == 3 {
			return none, err
		}
		slog.InfoContext(ctx, "ai answer corrected", "feature", r.Feature, "problem", problem)
		r.System = rules + "\n\nPerbaikan: " + problem + " Ikuti semua aturan di atas dan jangan menambah fakta di luar sumber."
	}
}

func isShort(value string, limit int) bool {
	value = strings.TrimSpace(value)
	return value != "" && len([]rune(value)) <= limit
}
