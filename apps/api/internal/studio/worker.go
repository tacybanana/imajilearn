package studio

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
)

const (
	// lease is how long a job may stay silent before another worker takes it over.
	lease    = 5 * time.Minute
	maxTries = 8
	workers  = 4
)

// errLost stops a worker whose job was taken over, stopped or deleted in the meantime.
var errLost = errors.New("studio: job lost")

// job is one row of media or documents while a worker holds it. The number of tries is its fence: a worker that comes back
// after its lease ran out finds a higher number and can no longer write.
type job struct {
	s     *Service
	table string
	id    string
	kind  string
	unit  string
	tries int
	run   func(context.Context) error
	// fail notes a final failure with its code. It reports whether the job was still ours.
	fail func(ctx context.Context, tx pgx.Tx, code string) (bool, error)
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

func (s *Service) nudge() {
	select {
	case s.wake <- struct{}{}:
	default:
	}
}

// Work takes one job from the queue and brings it as far as it gets. It reports whether there was one.
func (s *Service) Work(ctx context.Context) (bool, error) {
	for _, take := range []func(context.Context) (*job, error){s.takeMedia, s.takeDocument} {
		j, err := take(ctx)
		if errors.Is(err, pgx.ErrNoRows) {
			continue
		}
		if err != nil {
			return false, err
		}
		return true, s.finish(ctx, j)
	}
	return false, nil
}

// perAccount is how many of the workers one account may keep busy, so that a long queue of one teacher leaves room for others.
const perAccount = 2

// next claims the oldest waiting row of a table.
func next(table, columns string) string {
	return `update ` + table + ` set status = 'running', tries = tries + 1, run_after = now() + $1::interval where id = (
		select q.id from ` + table + ` q where q.status in ('queued', 'running') and q.run_after <= now()
			and (select count(*) from media r where r.account_id = q.account_id and r.status = 'running' and r.run_after > now())
				+ (select count(*) from documents r where r.account_id = q.account_id and r.status = 'running' and r.run_after > now()) < ` + strconv.Itoa(perAccount) + `
			order by q.run_after for update of q skip locked limit 1)
		returning id, kind, unit_id, tries, ` + columns
}

func (s *Service) finish(ctx context.Context, j *job) error {
	err := errors.New("too many tries")
	if j.tries <= maxTries {
		err = j.hold(ctx)
	}
	switch wait := ai.WaitOf(err); {
	case err == nil, errors.Is(err, errLost):
		return nil
	case ai.CodeOf(err) == ai.Pending:
		// Waiting for an order is not a failed try, and other jobs can use this worker meanwhile.
		return j.put(ctx, `status = 'queued', tries = tries - 1, run_after = now() + $3::interval`, wait)
	case ctx.Err() != nil:
		// The process is stopping. The job goes back at once instead of waiting for its lease.
		return j.put(context.WithoutCancel(ctx), `status = 'queued', tries = tries - 1, run_after = now()`)
	case wait > 0 && j.tries < maxTries:
		return j.put(ctx, `status = 'queued', run_after = now() + $3::interval`, wait*time.Duration(j.tries))
	}
	code := ai.CodeOf(err)
	if code == "" {
		slog.ErrorContext(ctx, "studio job failed", "id", j.id, "kind", j.kind, "error", err)
		code = interrupted
	}
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if ours, err := j.fail(ctx, tx, code); err != nil || !ours {
			return err
		}
		return ai.Release(ctx, tx, j.unit)
	})
}

// hold keeps the lease alive while the job runs, and stops the job once someone else owns it.
func (j *job) hold(parent context.Context) error {
	ctx, cancel := context.WithCancelCause(parent)
	defer cancel(nil)
	go func() {
		// Looks more often than the lease needs, so that a stopped job ends soon.
		beat := time.NewTicker(5 * time.Second)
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
	err := j.run(ctx)
	if context.Cause(ctx) == errLost {
		return errLost
	}
	return err
}

// put changes the row only while this worker still holds it. Arguments start at $3.
func (j *job) put(ctx context.Context, set string, args ...any) error {
	tag, err := j.s.pool.Exec(ctx, `update `+j.table+` set `+set+` where id = $1 and status = 'running' and tries = $2`, append([]any{j.id, j.tries}, args...)...)
	if err == nil && tag.RowsAffected() == 0 {
		err = errLost
	}
	return err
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
