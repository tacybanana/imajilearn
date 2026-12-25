package portal

import (
	"context"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/studio"
)

var (
	errSubmission = httpx.Fail(http.StatusNotFound, "SUBMISSION_NOT_FOUND", "Jawaban siswa tidak ditemukan.")
	errUngraded   = httpx.Fail(http.StatusConflict, "NOT_GRADABLE", "Tugas ini tidak dinilai.")
	errUnready    = httpx.Fail(http.StatusConflict, "SUBMISSION_NOT_READY", "Periksa jawabannya dan setujui lagi terlebih dahulu.")
	errNoConflict = httpx.Fail(http.StatusConflict, "NOT_IN_CONFLICT", "Nilai ini tidak sedang berbeda dengan buku nilai.")
	errColumnGone = httpx.Fail(http.StatusConflict, "COLUMN_DELETED", "Kolom Buku Nilai untuk tugas ini sudah dihapus.")
)

type Approval struct {
	Approved   int              `json:"approved"`
	Conflicts  int              `json:"conflicts" doc:"Disetujui, tetapi buku nilai sudah berisi nilai lain"`
	Assignment AssignmentDetail `json:"assignment"`
}

// gradebookCell is what the column holds for one student. Without a row, everything is empty.
type gradebookCell struct {
	score    *int64
	remedial bool
	excused  bool
}

func cellOf(ctx context.Context, tx pgx.Tx, assessmentID, studentID string) (c gradebookCell, err error) {
	err = tx.QueryRow(ctx, `select (score * 100)::bigint, remedial is not null, excused from scores where assessment_id = $1 and student_id = $2`, assessmentID, studentID).Scan(&c.score, &c.remedial, &c.excused)
	if errors.Is(err, pgx.ErrNoRows) {
		err = nil
	}
	return c, err
}

// untouched tells whether the cell is empty or still holds what the last approval wrote.
func (c gradebookCell) untouched(synced *int64) bool {
	return !c.excused && !c.remedial && (c.score == nil || synced != nil && *synced == *c.score)
}

// writeScore keeps a remedial score, because it stays a valid second try for the same column.
func writeScore(ctx context.Context, tx pgx.Tx, assessmentID, studentID string, hundredths int64) error {
	_, err := tx.Exec(ctx, `insert into scores (assessment_id, student_id, score) values ($1, $2, $3::bigint / 100.0)
		on conflict (assessment_id, student_id) do update set score = excluded.score, excused = false`, assessmentID, studentID, hundredths)
	return err
}

// touchColumn makes a grade table that is open elsewhere reload instead of overwriting what was approved.
func touchColumn(ctx context.Context, tx pgx.Tx, assessmentID string) error {
	_, err := tx.Exec(ctx, `update assessments set version = version + 1 where id = $1`, assessmentID)
	return err
}

type columnRef struct {
	id  string
	max int
}

// columnOf locks the column of a graded assignment. It is nil after the teacher deleted it.
func columnOf(ctx context.Context, tx pgx.Tx, assignmentID string) (*columnRef, error) {
	c := new(columnRef)
	err := tx.QueryRow(ctx, `select a.id, a.max_score from class_assignments t join assessments a on a.id = t.assessment_id where t.id = $1 for update of a`, assignmentID).Scan(&c.id, &c.max)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return c, err
}

// approve copies ready scores into the gradebook. A cell that someone changed by hand is never overwritten without asking.
func approve(ctx context.Context, tx pgx.Tx, a Assignment, ids []string) (done, conflicts int, err error) {
	rows, err := tx.Query(ctx, `select id, student_id, status, score, max_score, (synced_score * 100)::bigint from class_submissions
		where assignment_id = $1 and (cardinality($2::uuid[]) = 0 or id = any($2::uuid[])) order by student_id, attempt for update`, a.ID, append([]string{}, ids...))
	if err != nil {
		return 0, 0, err
	}
	type candidate struct {
		ID, StudentID, Status string
		Score, MaxScore       *float64
		Synced                *int64
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[candidate])
	if err != nil {
		return 0, 0, err
	}
	if len(ids) > 0 && len(list) != len(ids) {
		return 0, 0, errSubmission
	}
	column, err := columnOf(ctx, tx, a.ID)
	if err != nil {
		return 0, 0, err
	}
	wrote := false
	for _, x := range list {
		if !ready(x.Status) {
			if len(ids) == 1 && x.Status != approved {
				return 0, 0, errUnready
			}
			continue
		}
		if column == nil {
			if _, err := tx.Exec(ctx, `update class_submissions set sync = 'LINK_MISSING', version = version + 1 where id = $1`, x.ID); err != nil {
				return 0, 0, err
			}
			continue
		}
		cell, err := cellOf(ctx, tx, column.id, x.StudentID)
		if err != nil {
			return 0, 0, err
		}
		final := scale(*x.Score, *x.MaxScore, column.max)
		done++
		if !cell.untouched(x.Synced) {
			conflicts++
			if _, err := tx.Exec(ctx, `update class_submissions set status = 'APPROVED', final_score = $2::bigint / 100.0, sync = 'CONFLICT', conflict_score = $3::bigint / 100.0, version = version + 1 where id = $1`, x.ID, final, cell.score); err != nil {
				return 0, 0, err
			}
			continue
		}
		wrote = true
		if err := writeScore(ctx, tx, column.id, x.StudentID, final); err != nil {
			return 0, 0, err
		}
		if _, err := tx.Exec(ctx, `update class_submissions set status = 'APPROVED', final_score = $2::bigint / 100.0, synced_score = $2::bigint / 100.0, sync = 'SYNCED', conflict_score = null, version = version + 1 where id = $1`, x.ID, final); err != nil {
			return 0, 0, err
		}
	}
	if wrote {
		err = touchColumn(ctx, tx, column.id)
	}
	return done, conflicts, err
}

type SubmissionPath struct {
	AssignmentPath
	SubmissionID string `path:"submissionId" format:"uuid"`
}

func (s *Service) registerGrading() {
	// lock returns one submission at the version the teacher was looking at.
	lock := func(ctx context.Context, tx pgx.Tx, p SubmissionPath, version int) (Submission, error) {
		rows, err := tx.Query(ctx, submissionSQL+`where id = $1 and assignment_id = $2 for update`, p.SubmissionID, p.AssignmentID)
		if err != nil {
			return Submission{}, err
		}
		v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Submission])
		switch {
		case errors.Is(err, pgx.ErrNoRows):
			return v, errSubmission
		case err == nil && v.Version != version:
			return v, httpx.ErrVersion
		}
		return v, err
	}

	type marksInput struct {
		SubmissionPath
		Body struct {
			Version int                  `json:"version"`
			Marks   map[string]MarkInput `json:"marks" doc:"Semua soal, menurut id"`
		}
	}
	huma.Register(s.api, s.writing("gradeSubmission", http.MethodPut, "/classrooms/{id}/assignments/{assignmentId}/submissions/{submissionId}/marks", "Simpan skor dan catatan guru. Buku Nilai baru berubah setelah disetujui"),
		func(ctx context.Context, in *marksInput) (*httpx.Out[AssignmentDetail], error) {
			return s.changeAssignment(ctx, in.AssignmentPath, func(tx pgx.Tx, a Assignment) error {
				if a.Source != sourceExam {
					return errUngraded
				}
				x, err := lock(ctx, tx, in.SubmissionPath, in.Body.Version)
				if err != nil {
					return err
				}
				shared, err := sharedOf(ctx, tx, a.ID)
				if err != nil {
					return err
				}
				var questions []studio.ExamQuestion
				if questions, err = shared.questions(); err != nil {
					return err
				}
				marks, err := override(questions, x.Marks, in.Body.Marks)
				if err != nil {
					return err
				}
				score, _, complete := total(questions, marks)
				status := reviewed
				switch {
				case !complete:
					status = needsReview
				case x.Status == approved && x.Score != nil && *x.Score == score:
					status = approved
				case x.Status == approved || x.Status == regrade:
					status = regrade
				}
				_, err = tx.Exec(ctx, `update class_submissions set marks = $2, score = $3, status = $4, version = version + 1 where id = $1`, x.ID, marks, score, status)
				return err
			})
		})

	type approvalInput struct {
		AssignmentPath
		Body struct {
			SubmissionIDs []string `json:"submissionIds" maxItems:"60" format:"uuid" doc:"Kosong berarti semua yang siap"`
		}
	}
	huma.Register(s.api, s.writing("approveSubmissions", http.MethodPost, "/classrooms/{id}/assignments/{assignmentId}/approval", "Setujui skor dan masukkan ke Buku Nilai. Yang sudah disetujui dilewati"),
		func(ctx context.Context, in *approvalInput) (*httpx.Out[Approval], error) {
			var v Approval
			out, err := s.changeAssignment(ctx, in.AssignmentPath, func(tx pgx.Tx, a Assignment) (err error) {
				if a.Mode != modeGraded {
					return errUngraded
				}
				v.Approved, v.Conflicts, err = approve(ctx, tx, a, in.Body.SubmissionIDs)
				return err
			})
			if err != nil {
				return nil, err
			}
			v.Assignment = out.Body
			return httpx.OK(v), nil
		})

	type resolutionInput struct {
		SubmissionPath
		Body struct {
			Version int    `json:"version"`
			Use     string `json:"use" enum:"ASSIGNMENT,GRADEBOOK"`
		}
	}
	huma.Register(s.api, s.writing("resolveScoreConflict", http.MethodPut, "/classrooms/{id}/assignments/{assignmentId}/submissions/{submissionId}/resolution", "Pilih nilai tugas atau nilai di Buku Nilai saat keduanya berbeda"),
		func(ctx context.Context, in *resolutionInput) (*httpx.Out[AssignmentDetail], error) {
			return s.changeAssignment(ctx, in.AssignmentPath, func(tx pgx.Tx, a Assignment) error {
				x, err := lock(ctx, tx, in.SubmissionPath, in.Body.Version)
				if err != nil {
					return err
				}
				if x.Sync != "CONFLICT" {
					return errNoConflict
				}
				if in.Body.Use == "GRADEBOOK" {
					_, err = tx.Exec(ctx, `update class_submissions set sync = 'KEPT', conflict_score = null, version = version + 1 where id = $1`, x.ID)
					return err
				}
				// The approved score is older than the new marks, so it must not reach the gradebook.
				if x.Status != approved {
					return errUnready
				}
				column, err := columnOf(ctx, tx, a.ID)
				if err != nil {
					return err
				}
				if column == nil {
					return errColumnGone
				}
				var final int64
				if err := tx.QueryRow(ctx, `update class_submissions set sync = 'SYNCED', synced_score = final_score, conflict_score = null, version = version + 1 where id = $1 returning (final_score * 100)::bigint`, x.ID).Scan(&final); err != nil {
					return err
				}
				if err := writeScore(ctx, tx, column.id, x.StudentID, final); err != nil {
					return err
				}
				return touchColumn(ctx, tx, column.id)
			})
		})
}
