package review

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
	"github.com/tacybanana/imajilearn/apps/api/internal/studio"
)

const (
	memberItems  = 200
	libraryFiles = 12 << 20
)

var (
	errItem      = httpx.Fail(http.StatusNotFound, "LIBRARY_ITEM_NOT_FOUND", "Perangkat tidak ditemukan di pustaka sekolah.")
	errItemLimit = httpx.Fail(http.StatusConflict, "LIBRARY_LIMIT", "Maksimal 200 perangkat per anggota di pustaka sekolah.")
	errRights    = httpx.FailField("rights", "Konfirmasi bahwa Anda berhak membagikan perangkat ini di sekolah.")
)

type LibraryItem struct {
	ID          string    `json:"id" format:"uuid"`
	Kind        string    `json:"kind" enum:"MATERIAL,LKPD,EXAM"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	Subject     string    `json:"subject"`
	Grade       int       `json:"grade" doc:"0 bila tidak dicantumkan"`
	Publisher   string    `json:"publisher"`
	Mine        bool      `json:"mine"`
	Revocable   bool      `json:"revocable"`
	Copies      int       `json:"copies" doc:"Berapa kali disalin"`
	PublishedAt time.Time `json:"publishedAt"`
}

type LibraryDetail struct {
	LibraryItem
	Content studio.Copy `json:"content"`
	Files   []string    `json:"files"`
}

type LibraryCopy struct {
	Kind string `json:"kind" enum:"MATERIAL,LKPD,EXAM"`
	ID   string `json:"id" format:"uuid" doc:"Perangkat baru di akun sendiri"`
}

const itemSQL = `select f.id, f.kind, f.title, i.description, f.subject, f.grade, a.name, f.owner_id = $2, f.owner_id = $2 or $3, i.copies, f.created_at
	from library_items i join frozen_copies f on f.id = i.id join memberships m on m.id = f.owner_id join accounts a on a.id = m.account_id where i.school_id = $1 and i.revoked_at is null `

func oneItem(ctx context.Context, q db.Q, m schools.Member, id string) (LibraryItem, error) {
	rows, err := q.Query(ctx, itemSQL+`and i.id = $4`, m.SchoolID, m.ID, m.Is(schools.Admin), id)
	if err != nil {
		return LibraryItem{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[LibraryItem])
	if errors.Is(err, pgx.ErrNoRows) {
		err = errItem
	}
	return v, err
}

type library struct {
	Items []LibraryItem `json:"items"`
}

func (s *Service) registerLibrary() {
	huma.Register(s.api, s.sch.Op("listLibrary", http.MethodGet, "/school/library", "Pustaka bersama sekolah, terbaru lebih dulu", schools.Members),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[library], error) {
			m := schools.From(ctx)
			rows, err := s.pool.Query(ctx, itemSQL+`order by f.created_at desc, f.id limit $4`, m.SchoolID, m.ID, m.Is(schools.Admin), listLimit)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[LibraryItem])
			return httpx.OK(library{Items: items}), err
		})

	type publishInput struct {
		Body struct {
			ID          string `json:"id" format:"uuid"`
			Kind        string `json:"kind" enum:"MATERIAL,LKPD,EXAM"`
			SourceID    string `json:"sourceId" format:"uuid"`
			Title       string `json:"title" minLength:"1" maxLength:"200"`
			Description string `json:"description" maxLength:"2000"`
			Rights      bool   `json:"rights" doc:"Pembagi menyatakan berhak membagikannya"`
		}
	}
	huma.Register(s.api, s.sch.Op("publishToLibrary", http.MethodPost, "/school/library", "Bagikan salinan perangkat sendiri ke pustaka sekolah", schools.Members),
		func(ctx context.Context, in *publishInput) (*httpx.Out[LibraryItem], error) {
			b := in.Body
			b.Title = strings.Join(strings.Fields(b.Title), " ")
			if b.Title == "" {
				return nil, httpx.FailField("title", "Wajib diisi")
			}
			if !b.Rights {
				return nil, errRights
			}
			var v LibraryItem
			err := s.sch.Change(ctx, schools.Members, func(tx pgx.Tx, m schools.Member) error {
				var count int
				if err := tx.QueryRow(ctx, `select count(*) from library_items i join frozen_copies f on f.id = i.id where f.owner_id = $1 and i.id <> $2`, m.ID, b.ID).Scan(&count); err != nil {
					return err
				}
				if count >= memberItems {
					return errItemLimit
				}
				c, files, err := studio.Freeze(ctx, tx, m.Account.ID, b.Kind, b.SourceID, "", false)
				if err != nil {
					return err
				}
				fresh, err := keep(ctx, tx, m, b.ID, b.Title, c, files, libraryFiles)
				if err != nil {
					return err
				}
				if fresh {
					if _, err := tx.Exec(ctx, `insert into library_items (id, school_id, description) values ($1, $2, $3)`, b.ID, m.SchoolID, strings.TrimSpace(b.Description)); err != nil {
						return err
					}
					if err := schools.Log(ctx, tx, m, "library.published", &b.ID); err != nil {
						return err
					}
				}
				v, err = oneItem(ctx, tx, m, b.ID)
				return err
			})
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.sch.Op("getLibraryItem", http.MethodGet, "/school/library/{id}", "Isi satu perangkat di pustaka", schools.Members),
		func(ctx context.Context, in *IDPath) (*httpx.Out[LibraryDetail], error) {
			var v LibraryDetail
			var err error
			if v.LibraryItem, err = oneItem(ctx, s.pool, schools.From(ctx), in.ID); err != nil {
				return nil, err
			}
			v.Content, v.Files, err = contentOf(ctx, s.pool, in.ID)
			return httpx.OK(v), err
		})

	asset := s.sch.Op("getLibraryFile", http.MethodGet, "/school/library/{id}/files/{name}", "Gambar perangkat di pustaka", schools.Members)
	asset.Responses = binary
	huma.Register(s.api, asset, func(ctx context.Context, in *FilePath) (*huma.StreamResponse, error) {
		if _, err := oneItem(ctx, s.pool, schools.From(ctx), in.ID); err != nil {
			return nil, err
		}
		return file(ctx, s.pool, *in)
	})

	huma.Register(s.api, s.sch.Op("revokeLibraryItem", http.MethodDelete, "/school/library/{id}", "Cabut dari pustaka. Salinan yang sudah diambil tetap ada", schools.Members),
		func(ctx context.Context, in *IDPath) (*struct{}, error) {
			return nil, s.sch.Change(ctx, schools.Members, func(tx pgx.Tx, m schools.Member) error {
				v, err := oneItem(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				if !v.Revocable {
					return httpx.ErrForbidden
				}
				if _, err := tx.Exec(ctx, `update library_items set revoked_at = now() where id = $1`, in.ID); err != nil {
					return err
				}
				return schools.Log(ctx, tx, m, "library.revoked", &in.ID)
			})
		})

	huma.Register(s.api, s.sch.Op("copyLibraryItem", http.MethodPost, "/school/library/{id}/copies", "Salin perangkat ke akun sendiri", schools.Members),
		func(ctx context.Context, in *IDPath) (*httpx.Out[LibraryCopy], error) {
			var v LibraryCopy
			err := s.sch.Change(ctx, schools.Members, func(tx pgx.Tx, m schools.Member) error {
				item, err := oneItem(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				c, _, err := contentOf(ctx, tx, in.ID)
				if err != nil {
					return err
				}
				rows, err := tx.Query(ctx, `select name, body from frozen_files where copy_id = $1`, in.ID)
				if err != nil {
					return err
				}
				files, err := pgx.CollectRows(rows, pgx.RowToStructByPos[studio.CopyFile])
				if err != nil {
					return err
				}
				c.Title, v.Kind = item.Title, item.Kind
				if v.ID, err = c.Adopt(ctx, tx, m.Account.ID, files); err != nil {
					return err
				}
				if _, err := tx.Exec(ctx, `update library_items set copies = copies + 1 where id = $1`, in.ID); err != nil {
					return err
				}
				return schools.Log(ctx, tx, m, "library.copied", &in.ID)
			})
			return httpx.OK(v), err
		})
}
