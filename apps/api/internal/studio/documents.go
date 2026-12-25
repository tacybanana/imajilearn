package studio

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/pdf"
)

var (
	errDocument = httpx.Fail(http.StatusNotFound, "DOCUMENT_NOT_FOUND", "Dokumen tidak ditemukan.")
	errFull     = httpx.Fail(http.StatusConflict, "DOCUMENT_LIMIT", "Pustaka sudah penuh. Hapus dokumen lama terlebih dahulu.")
	errWorking  = httpx.Fail(http.StatusConflict, "DOCUMENT_BUSY", "Isinya sedang dibuat. Tunggu sampai selesai atau hentikan dulu.")
	errSources  = httpx.FailField("sources", "Pilih materi atau tulis teks sumber.")
)

// SourceInput names a material with its pages, or brings a text of its own.
type SourceInput struct {
	MaterialID string `json:"materialId,omitempty" format:"uuid"`
	Pages      []int  `json:"pages,omitempty" maxItems:"100"`
	Title      string `json:"title,omitempty" maxLength:"120"`
	Text       string `json:"text,omitempty" maxLength:"40000"`
}

type DocumentSource struct {
	MaterialID string `json:"materialId,omitempty"`
	Title      string `json:"title"`
	Pages      []int  `json:"pages"`
}

type DocumentInfo struct {
	ID          string           `json:"id" format:"uuid"`
	Title       string           `json:"title"`
	Subject     string           `json:"subject"`
	Grade       int              `json:"grade"`
	Variety     string           `json:"variety" doc:"Jenis ujian, jenis LKPD, atau semester modul ajar"`
	Items       int              `json:"items" doc:"Jumlah soal atau butir"`
	Sources     []DocumentSource `json:"sources"`
	Status      string           `json:"status" enum:"draft,queued,running,ready,failed"`
	Done        int              `json:"done"`
	Total       int              `json:"total"`
	Waiting     bool             `json:"waiting" doc:"Menunggu layanan AI sebelum mencoba lagi"`
	Problem     *MediaProblem    `json:"problem"`
	Version     int              `json:"version"`
	UpdatedAt   time.Time        `json:"updatedAt"`
	GeneratedAt *time.Time       `json:"generatedAt"`
}

// Document is one paper. T is what sets its kind apart.
type Document[T any] struct {
	DocumentInfo
	Body T `json:"body"`
}

type documentList struct {
	Items []DocumentInfo `json:"items"`
	Limit int            `json:"limit"`
}

// docKind holds what the kinds do differently.
type docKind[T any] struct {
	kind, path, name string
	limit            int
	mostSources      int
	// prepare checks what a teacher sent and fills what only the server decides. Old is nil for a new document.
	prepare func(ctx context.Context, q db.Q, me string, v, old *Document[T]) error
	// tally returns the variety and the number of items for the library.
	tally func(body T) (string, int)
	// variant changes a copy, for example into a remedial test. Without it every copy is alike.
	variant func(v *Document[T], name string) error
	// generate fills the body, and calls save after each part that is worth keeping.
	generate func(ctx context.Context, j *job, v *Document[T], texts []string, save func(done, total int) error) error
}

const documentSQL = `select id, title, subject, grade, variety, items, sources, status, done, total, status = 'queued' and run_after > now(),
	case when error <> '' then jsonb_build_object('code', error) end, version, updated_at, generated_at`

func scanDocument(row pgx.CollectableRow, more ...any) (v DocumentInfo, err error) {
	err = row.Scan(append([]any{&v.ID, &v.Title, &v.Subject, &v.Grade, &v.Variety, &v.Items, &v.Sources, &v.Status, &v.Done, &v.Total, &v.Waiting,
		&v.Problem, &v.Version, &v.UpdatedAt, &v.GeneratedAt}, more...)...)
	if v.Problem != nil {
		v.Problem.Message = failureText(v.Problem.Code)
	}
	return v, err
}

func (k docKind[T]) own(ctx context.Context, q db.Q, me, id, lock string) (*Document[T], error) {
	rows, err := q.Query(ctx, documentSQL+`, body from documents where id = $1 and account_id = $2 and kind = $3 `+lock, id, me, k.kind)
	if err != nil {
		return nil, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, func(row pgx.CollectableRow) (*Document[T], error) {
		v := new(Document[T])
		var err error
		v.DocumentInfo, err = scanDocument(row, &v.Body)
		return v, err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		err = errDocument
	}
	return v, err
}

// change locks a document for an edit that was based on the given version.
func (k docKind[T]) change(ctx context.Context, tx pgx.Tx, me, id string, version int) (*Document[T], error) {
	v, err := k.own(ctx, tx, me, id, `for update`)
	switch {
	case err != nil:
		return nil, err
	case v.Status == "queued" || v.Status == "running":
		return nil, errWorking
	case v.Version != version:
		return nil, httpx.ErrVersion
	}
	return v, nil
}

// room holds the account, so that two requests cannot both take the last place.
func (k docKind[T]) room(ctx context.Context, tx pgx.Tx, me, id string) error {
	if _, err := tx.Exec(ctx, `select 1 from accounts where id = $1 for no key update`, me); err != nil {
		return err
	}
	var n int
	if err := tx.QueryRow(ctx, `select count(*) from documents where account_id = $1 and kind = $2 and id <> $3`, me, k.kind, id).Scan(&n); err != nil {
		return err
	}
	if n >= k.limit {
		return errFull
	}
	return nil
}

func (k docKind[T]) insert(ctx context.Context, tx pgx.Tx, me string, v *Document[T], texts []string) error {
	body, err := json.Marshal(v.Body)
	if err != nil {
		return err
	}
	variety, items := k.tally(v.Body)
	_, err = tx.Exec(ctx, `insert into documents (id, account_id, kind, title, subject, grade, variety, items, body, sources, source_texts, status, generated_at)
		values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, case when $12::timestamptz is null then 'draft' else 'ready' end, $12) on conflict (id) do nothing`,
		v.ID, me, k.kind, v.Title, v.Subject, v.Grade, variety, items, body, v.Sources, texts, v.GeneratedAt)
	return err
}

// readSources copies the chosen texts.
func readSources(ctx context.Context, tx pgx.Tx, me string, in []SourceInput) (sources []DocumentSource, texts []string, err error) {
	sources, texts = []DocumentSource{}, []string{}
	for _, s := range in {
		if s.MaterialID == "" {
			text := cleanText(s.Text)
			if text == "" {
				return nil, nil, errSources
			}
			sources, texts = append(sources, DocumentSource{Title: oneLine(s.Title, 120), Pages: []int{}}), append(texts, text)
			continue
		}
		m, err := ownMaterial(ctx, tx, me, s.MaterialID)
		if err != nil {
			return nil, nil, err
		}
		if m.Archived {
			return nil, nil, errArchived
		}
		pages, err := choose(s.Pages, m.Pages)
		if err != nil {
			return nil, nil, err
		}
		text, err := usableText(ctx, tx, m.ID, pages)
		if err != nil {
			return nil, nil, err
		}
		var sections []pdf.Section
		if err := tx.QueryRow(ctx, `select sections from materials where id = $1`, m.ID).Scan(&sections); err != nil {
			return nil, nil, err
		}
		sources, texts = append(sources, DocumentSource{MaterialID: m.ID, Title: labelOf(m, sections, pages), Pages: pages}), append(texts, text)
	}
	return sources, texts, nil
}

type DocumentPath struct {
	ID string `path:"id" format:"uuid"`
}

type documentCreate[T any] struct {
	Body struct {
		ID      string        `json:"id" format:"uuid"`
		Title   string        `json:"title" maxLength:"120" doc:"Kosong memakai nama bawaan"`
		Subject string        `json:"subject" maxLength:"100"`
		Grade   int           `json:"grade" minimum:"1" maximum:"6"`
		Sources []SourceInput `json:"sources" maxItems:"30"`
		Body    T             `json:"body"`
	}
}

type documentUpdate[T any] struct {
	DocumentPath
	Body struct {
		Version int    `json:"version"`
		Title   string `json:"title" maxLength:"120"`
		Subject string `json:"subject" maxLength:"100"`
		Grade   int    `json:"grade" minimum:"1" maximum:"6"`
		Body    T      `json:"body"`
	}
}

type documentCopy struct {
	DocumentPath
	Body struct {
		ID      string `json:"id" format:"uuid"`
		Variant string `json:"variant,omitempty" enum:"remedial"`
	}
}

type documentGeneration struct {
	DocumentPath
	Body struct {
		Version int `json:"version"`
	}
}

type documentDelete struct {
	DocumentPath
	Version int `query:"version" required:"true"`
}

// registerDocuments opens the endpoints of one kind and puts its generator to work.
func registerDocuments[T any](s *Service, k docKind[T]) {
	one := k.path + "/{id}"
	respond := func(v *Document[T], err error) (*httpx.Out[Document[T]], error) {
		if err != nil {
			return nil, err
		}
		return httpx.OK(*v), nil
	}

	huma.Register(s.api, s.reading("list"+k.name+"s", k.path, "Pustaka, terbaru lebih dulu"),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[documentList], error) {
			rows, err := s.pool.Query(ctx, documentSQL+` from documents where account_id = $1 and kind = $2 order by updated_at desc, id`, accounts.From(ctx).ID, k.kind)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (DocumentInfo, error) { return scanDocument(row) })
			return httpx.OK(documentList{Items: items, Limit: k.limit}), err
		})

	huma.Register(s.api, s.writing("create"+k.name, http.MethodPost, k.path, "Siapkan dokumen dari materi atau teks. Permintaan ulang dengan ID yang sama tidak membuat dokumen kedua"),
		func(ctx context.Context, in *documentCreate[T]) (*httpx.Out[Document[T]], error) {
			var v *Document[T]
			err := s.change(ctx, func(tx pgx.Tx, me string) error {
				if err := k.room(ctx, tx, me, in.Body.ID); err != nil {
					return err
				}
				if len(in.Body.Sources) > k.mostSources {
					return httpx.FailField("sources", "Terlalu banyak sumber.")
				}
				sources, texts, err := readSources(ctx, tx, me, in.Body.Sources)
				if err != nil {
					return err
				}
				fresh := &Document[T]{DocumentInfo: DocumentInfo{ID: in.Body.ID, Title: oneLine(in.Body.Title, 120), Subject: oneLine(in.Body.Subject, 100), Grade: in.Body.Grade, Sources: sources}, Body: in.Body.Body}
				if err := k.prepare(ctx, tx, me, fresh, nil); err != nil {
					return err
				}
				if err := k.insert(ctx, tx, me, fresh, texts); err != nil {
					return err
				}
				v, err = k.own(ctx, tx, me, in.Body.ID, "")
				return err
			})
			return respond(v, err)
		})

	huma.Register(s.api, s.reading("get"+k.name, one, "Satu dokumen beserta isinya"),
		func(ctx context.Context, in *DocumentPath) (*httpx.Out[Document[T]], error) {
			return respond(k.own(ctx, s.pool, accounts.From(ctx).ID, in.ID, ""))
		})

	huma.Register(s.api, s.writing("update"+k.name, http.MethodPut, one, "Simpan perubahan guru"),
		func(ctx context.Context, in *documentUpdate[T]) (*httpx.Out[Document[T]], error) {
			var v *Document[T]
			err := s.change(ctx, func(tx pgx.Tx, me string) error {
				old, err := k.change(ctx, tx, me, in.ID, in.Body.Version)
				if err != nil {
					return err
				}
				edited := &Document[T]{DocumentInfo: old.DocumentInfo, Body: in.Body.Body}
				edited.Title, edited.Subject, edited.Grade = oneLine(in.Body.Title, 120), oneLine(in.Body.Subject, 100), in.Body.Grade
				if err := k.prepare(ctx, tx, me, edited, old); err != nil {
					return err
				}
				body, err := json.Marshal(edited.Body)
				if err != nil {
					return err
				}
				variety, items := k.tally(edited.Body)
				if _, err := tx.Exec(ctx, `update documents set title = $2, subject = $3, grade = $4, variety = $5, items = $6, body = $7, error = '', version = version + 1, updated_at = now() where id = $1`,
					in.ID, edited.Title, edited.Subject, edited.Grade, variety, items, body); err != nil {
					return err
				}
				v, err = k.own(ctx, tx, me, in.ID, "")
				return err
			})
			return respond(v, err)
		})

	huma.Register(s.api, s.writing("copy"+k.name, http.MethodPost, one+"/copies", "Duplikat dokumen"),
		func(ctx context.Context, in *documentCopy) (*httpx.Out[Document[T]], error) {
			var v *Document[T]
			err := s.change(ctx, func(tx pgx.Tx, me string) error {
				made, err := k.own(ctx, tx, me, in.ID, "")
				if err != nil {
					return err
				}
				if err := k.room(ctx, tx, me, in.Body.ID); err != nil {
					return err
				}
				var texts []string
				if err := tx.QueryRow(ctx, `select source_texts from documents where id = $1`, in.ID).Scan(&texts); err != nil {
					return err
				}
				made.ID = in.Body.ID
				if k.variant != nil && in.Body.Variant != "" {
					err = k.variant(made, in.Body.Variant)
				} else {
					made.Title = oneLine(cutRunes(made.Title, 110)+" (salinan)", 120)
				}
				if err != nil {
					return err
				}
				if err := k.insert(ctx, tx, me, made, texts); err != nil {
					return err
				}
				if _, err := tx.Exec(ctx, `insert into document_pictures (document_id, prompt, body, source_page)
					select $2, prompt, body, source_page from document_pictures where document_id = $1 and body is not null on conflict do nothing`, in.ID, in.Body.ID); err != nil {
					return err
				}
				v, err = k.own(ctx, tx, me, in.Body.ID, "")
				return err
			})
			return respond(v, err)
		})

	huma.Register(s.api, s.writing("generate"+k.name, http.MethodPost, one+"/generation", "Isi dokumen dengan AI"),
		func(ctx context.Context, in *documentGeneration) (*httpx.Out[Document[T]], error) {
			var v *Document[T]
			err := s.change(ctx, func(tx pgx.Tx, me string) (err error) {
				if v, err = k.own(ctx, tx, me, in.ID, `for update`); err != nil {
					return err
				}
				if v.Status == "queued" || v.Status == "running" {
					// The same request again. The first one is already at work.
					return nil
				}
				if v.Version != in.Body.Version {
					return httpx.ErrVersion
				}
				if s.kit == nil {
					return errOff
				}
				unit, err := ai.Reserve(ctx, tx, me, k.kind)
				if err != nil {
					return err
				}
				if _, err = tx.Exec(ctx, `update documents set status = 'queued', error = '', done = 0, total = 0, tries = 0, run_after = now(), unit_id = $2 where id = $1`, in.ID, unit); err != nil {
					return err
				}
				v, err = k.own(ctx, tx, me, in.ID, "")
				return err
			})
			if err == nil {
				s.nudge()
			}
			return respond(v, err)
		})

	stop := s.writing("stop"+k.name, http.MethodDelete, one+"/generation", "Hentikan pembuatan. Bagian yang sudah jadi tetap ada")
	stop.DefaultStatus = http.StatusOK
	huma.Register(s.api, stop, func(ctx context.Context, in *DocumentPath) (*httpx.Out[Document[T]], error) {
		var v *Document[T]
		err := s.change(ctx, func(tx pgx.Tx, me string) (err error) {
			if v, err = k.own(ctx, tx, me, in.ID, `for update`); err != nil || (v.Status != "queued" && v.Status != "running") {
				return err
			}
			var unit string
			var tries int
			if err := tx.QueryRow(ctx, `update documents set status = case when generated_at is null then 'draft' else 'ready' end where id = $1 returning unit_id, tries`, in.ID).Scan(&unit, &tries); err != nil {
				return err
			}
			if tries == 0 {
				// Nothing was asked yet, so nothing was spent.
				if err := ai.Release(ctx, tx, unit); err != nil {
					return err
				}
			}
			v, err = k.own(ctx, tx, me, in.ID, "")
			return err
		})
		return respond(v, err)
	})

	huma.Register(s.api, s.writing("delete"+k.name, http.MethodDelete, one, "Hapus dokumen"),
		func(ctx context.Context, in *documentDelete) (*struct{}, error) {
			return nil, s.change(ctx, func(tx pgx.Tx, me string) error {
				if _, err := k.change(ctx, tx, me, in.ID, in.Version); err != nil {
					return err
				}
				_, err := tx.Exec(ctx, `delete from documents where id = $1`, in.ID)
				return err
			})
		})

	s.generators[k.kind] = func(ctx context.Context, j *job) error {
		var me string
		var texts []string
		if err := s.pool.QueryRow(ctx, `select account_id, source_texts from documents where id = $1`, j.id).Scan(&me, &texts); err != nil {
			return err
		}
		v, err := k.own(ctx, s.pool, me, j.id, "")
		if err != nil {
			return err
		}
		keep := func(more string) func(done, total int) error {
			return func(done, total int) error {
				body, err := json.Marshal(v.Body)
				if err != nil {
					return err
				}
				_, items := k.tally(v.Body)
				return j.put(ctx, `body = $3, items = $4, done = $5, total = $6, version = version + 1, updated_at = now()`+more, body, items, done, total)
			}
		}
		if err := k.generate(ctx, j, v, texts, keep("")); err != nil {
			return err
		}
		return keep(`, status = 'ready', generated_at = now()`)(0, 0)
	}
}

func (s *Service) takeDocument(ctx context.Context) (*job, error) {
	j := &job{s: s, table: "documents"}
	j.run = func(ctx context.Context) error { return s.generators[j.kind](ctx, j) }
	j.fail = func(ctx context.Context, tx pgx.Tx, code string) (bool, error) {
		// A document that was finished once stays usable.
		tag, err := tx.Exec(ctx, `update documents set status = case when generated_at is null then 'failed' else 'ready' end, error = $3 where id = $1 and status = 'running' and tries = $2`, j.id, j.tries, code)
		return tag.RowsAffected() > 0, err
	}
	var title string
	return j, s.pool.QueryRow(ctx, next("documents", "title"), lease).Scan(&j.id, &j.kind, &j.unit, &j.tries, &title)
}

// schoolOf is the name to print on a paper. A teacher without a school writes it by hand.
func schoolOf(ctx context.Context, q db.Q, me string) (name string, err error) {
	err = q.QueryRow(ctx, `select s.name from memberships m join schools s on s.id = m.school_id where m.account_id = $1 and m.ended_at is null`, me).Scan(&name)
	if errors.Is(err, pgx.ErrNoRows) {
		err = nil
	}
	return name, err
}
