package studio

import (
	"bytes"
	"context"
	"errors"
	"io"
	"mime/multipart"
	"net/http"
	"path"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/pdf"
)

const (
	fileLimit     = 10 << 20
	materialLimit = 500

	typePDF  = "application/pdf"
	typeText = "text/plain"

	unreadable   = "UNREADABLE"
	tooLong      = "TOO_LONG"
	tooManyPages = "TOO_MANY_PAGES"
)

var (
	errMaterial      = httpx.Fail(http.StatusNotFound, "MATERIAL_NOT_FOUND", "Materi tidak ditemukan.")
	errMaterialLimit = httpx.Fail(http.StatusConflict, "MATERIAL_LIMIT", "Maksimal 500 materi per akun. Hapus materi lama terlebih dahulu.")
	errArchived      = httpx.Fail(http.StatusConflict, "MATERIAL_ARCHIVED", "Pulihkan materi ini terlebih dahulu.")
	errFileType      = httpx.FailField("file", "Pilih file PDF atau TXT.")
	errFileSize      = httpx.FailField("file", "File maksimal 10 MB.")
	errNoSource      = httpx.FailField("text", "Pilih file atau isi teks materi.")
	errTextLength    = httpx.FailField("text", "Teks materi maksimal 40.000 karakter.")
	errPage          = httpx.Fail(http.StatusNotFound, "PAGE_NOT_FOUND", "Halaman tidak ditemukan.")
	errSubject       = httpx.FailField("subjectId", "Mapel tidak ditemukan.")
)

type MaterialFile struct {
	Name string `json:"name"`
	Type string `json:"type" enum:"application/pdf,text/plain"`
	Size int    `json:"size"`
}

type Material struct {
	ID        string        `json:"id" format:"uuid"`
	Title     string        `json:"title"`
	SubjectID *string       `json:"subjectId" format:"uuid"`
	File      *MaterialFile `json:"file"`
	Pages     int           `json:"pages" doc:"Jumlah halaman PDF, 0 untuk teks"`
	Problem   string        `json:"problem" enum:",UNREADABLE,TOO_LONG,TOO_MANY_PAGES" doc:"Alasan teks belum bisa dipakai sekaligus"`
	Pinned    bool          `json:"pinned"`
	Archived  bool          `json:"archived"`
	Version   int           `json:"version"`
	CreatedAt time.Time     `json:"createdAt"`
	Media     []string      `json:"media" doc:"Jenis media yang sudah jadi"`
}

const materialSQL = `select m.id, m.title, m.subject_id,
		case when m.file_name is not null then jsonb_build_object('name', m.file_name, 'type', m.file_type, 'size', m.file_size) end,
		m.pages, m.problem, m.pinned, m.archived, m.version, m.created_at,
		array(select distinct kind from media where material_id = m.id and generated_at is not null order by kind)
	from materials m where m.account_id = $1 `

func ownMaterial(ctx context.Context, q db.Q, me, id string) (Material, error) {
	rows, err := q.Query(ctx, materialSQL+`and m.id = $2`, me, id)
	if err != nil {
		return Material{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Material])
	if errors.Is(err, pgx.ErrNoRows) {
		err = errMaterial
	}
	return v, err
}

// MaterialDetail adds what only the page of one material needs.
type MaterialDetail struct {
	Material
	Text     string        `json:"text"`
	Sections []pdf.Section `json:"sections" doc:"Bab atau kelompok halaman yang bisa dipilih"`
}

type materialList struct {
	Items []Material `json:"items"`
}

// uploaded is a source after its text was read.
type uploaded struct {
	text, problem string
	file          *MaterialFile
	body          []byte
	pages         []string
	sections      []pdf.Section
}

func readUpload(name string, file multipart.File, size int64) (up uploaded, err error) {
	if size > fileLimit {
		return up, errFileSize
	}
	if up.body, err = io.ReadAll(io.LimitReader(file, fileLimit+1)); err != nil {
		return up, err
	}
	if len(up.body) > fileLimit {
		return up, errFileSize
	}
	// Browsers send a bare name, but nothing stops another client from sending a path.
	name = oneLine(path.Base(strings.ReplaceAll(name, `\`, "/")), 255)
	up.sections = []pdf.Section{}
	switch strings.ToLower(path.Ext(name)) {
	case ".txt":
		up.file = &MaterialFile{Name: name, Type: typeText, Size: len(up.body)}
		if !utf8.Valid(up.body) || bytes.ContainsRune(up.body, 0) {
			up.problem = unreadable
			return up, nil
		}
		up.text = strings.TrimSpace(strings.TrimPrefix(string(up.body), "\ufeff"))
	case ".pdf":
		if !bytes.HasPrefix(up.body, []byte("%PDF-")) {
			return up, errFileType
		}
		up.file = &MaterialFile{Name: name, Type: typePDF, Size: len(up.body)}
		doc, err := pdf.Read(up.body)
		switch {
		case errors.Is(err, pdf.ErrTooLong):
			up.problem = tooManyPages
			return up, nil
		case errors.Is(err, pdf.ErrUnreadable):
			up.problem = unreadable
			return up, nil
		case err != nil:
			return up, err
		}
		up.pages, up.sections = doc.Pages, doc.Sections
		up.text = strings.TrimSpace(strings.Join(doc.Pages, "\n\n"))
	default:
		return up, errFileType
	}
	switch {
	case up.text == "":
		up.problem = unreadable
	case utf8.RuneCountInString(up.text) > pdf.TextLimit:
		up.text, up.problem = "", tooLong
	}
	return up, nil
}

func (s *Service) registerMaterials() {
	huma.Register(s.api, s.reading("listMaterials", "/materials", "Semua materi guru, yang disematkan lebih dulu"),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[materialList], error) {
			rows, err := s.pool.Query(ctx, materialSQL+`order by m.pinned desc, m.created_at desc, m.id`, accounts.From(ctx).ID)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Material])
			return httpx.OK(materialList{Items: items}), err
		})

	type uploadForm struct {
		ID        string        `form:"id" format:"uuid" required:"true" doc:"Dibuat klien, sehingga kiriman ulang tidak menambah materi kedua"`
		Title     string        `form:"title" minLength:"1" maxLength:"120" required:"true"`
		SubjectID string        `form:"subjectId" required:"false"`
		Text      string        `form:"text" required:"false"`
		File      huma.FormFile `form:"file" required:"false"`
	}
	type uploadInput struct {
		RawBody huma.MultipartFormFiles[uploadForm]
	}
	upload := httpx.Upload(s.writing("createMaterial", http.MethodPost, "/materials", "Simpan materi dari PDF, TXT, atau teks"), fileLimit)
	huma.Register(s.api, upload, func(ctx context.Context, in *uploadInput) (*httpx.Out[Material], error) {
		me, form := accounts.From(ctx).ID, in.RawBody.Data()
		if form.File.IsSet {
			// An open file cannot be removed after the request on every system.
			defer form.File.Close()
		}
		title := oneLine(form.Title, 120)
		if title == "" {
			return nil, httpx.FailField("title", "Wajib diisi")
		}
		if err := httpx.Limit(ctx, s.pool, "material", me, 60, time.Hour); err != nil {
			return nil, err
		}
		up := uploaded{sections: []pdf.Section{}}
		if form.File.IsSet {
			done, err := s.pdfs.take(ctx, me)
			if err != nil {
				return nil, err
			}
			defer done()
			if up, err = readUpload(form.File.Filename, form.File.File, form.File.Size); err != nil {
				return nil, err
			}
		}
		// Typed text wins over the text in the file, which helps with a scanned PDF.
		if typed := strings.TrimSpace(strings.ReplaceAll(form.Text, "\x00", "")); typed != "" {
			if utf8.RuneCountInString(typed) > pdf.TextLimit {
				return nil, errTextLength
			}
			up.text, up.problem = typed, ""
		} else if up.file == nil {
			return nil, errNoSource
		}
		var subject *string
		if form.SubjectID != "" {
			subject = &form.SubjectID
		}
		var v Material
		err := s.change(ctx, func(tx pgx.Tx, me string) error {
			if _, err := tx.Exec(ctx, `select 1 from accounts where id = $1 for no key update`, me); err != nil {
				return err
			}
			var n int
			if err := tx.QueryRow(ctx, `select count(*) from materials where account_id = $1 and id <> $2`, me, form.ID).Scan(&n); err != nil {
				return err
			}
			if n >= materialLimit {
				return errMaterialLimit
			}
			var name, kind *string
			var size *int
			if up.file != nil {
				name, kind, size = &up.file.Name, &up.file.Type, &up.file.Size
			}
			tag, err := tx.Exec(ctx, `insert into materials (id, account_id, subject_id, title, text, problem, file_name, file_type, file_size, pages, sections)
				values ($1, $2, $3::text::uuid, $4, $5, $6, $7, $8, $9, $10, $11) on conflict (id) do nothing`,
				form.ID, me, subject, title, up.text, up.problem, name, kind, size, len(up.pages), up.sections)
			if db.IsForeignKey(err) || db.IsInvalidText(err) {
				return errSubject
			}
			if err != nil {
				return err
			}
			if tag.RowsAffected() == 1 && up.file != nil {
				if _, err := tx.Exec(ctx, `insert into material_files (material_id, body, page_texts) values ($1, $2, $3)`, form.ID, up.body, append([]string{}, up.pages...)); err != nil {
					return err
				}
			}
			// A repeated request lands here and finds the first one. Someone else's number is simply not found.
			v, err = ownMaterial(ctx, tx, me, form.ID)
			return err
		})
		return httpx.OK(v), err
	})

	huma.Register(s.api, s.reading("getMaterial", "/materials/{id}", "Satu materi beserta teks dan babnya"),
		func(ctx context.Context, in *MaterialPath) (*httpx.Out[MaterialDetail], error) {
			var v MaterialDetail
			var err error
			if v.Material, err = ownMaterial(ctx, s.pool, accounts.From(ctx).ID, in.ID); err != nil {
				return nil, err
			}
			err = s.pool.QueryRow(ctx, `select text, sections from materials where id = $1`, in.ID).Scan(&v.Text, &v.Sections)
			return httpx.OK(v), err
		})

	type materialUpdateInput struct {
		MaterialPath
		Body struct {
			Version   int     `json:"version"`
			SubjectID *string `json:"subjectId" format:"uuid"`
			Pinned    bool    `json:"pinned"`
			Archived  bool    `json:"archived"`
		}
	}
	huma.Register(s.api, s.writing("updateMaterial", http.MethodPut, "/materials/{id}", "Pindahkan, sematkan, atau arsipkan materi"),
		func(ctx context.Context, in *materialUpdateInput) (*httpx.Out[Material], error) {
			var v Material
			err := s.change(ctx, func(tx pgx.Tx, me string) (err error) {
				if _, err = ownMaterial(ctx, tx, me, in.ID); err != nil {
					return err
				}
				tag, err := tx.Exec(ctx, `update materials set version = version + 1, subject_id = $3, pinned = $4, archived = $5 where id = $1 and version = $2`,
					in.ID, in.Body.Version, in.Body.SubjectID, in.Body.Pinned, in.Body.Archived)
				if db.IsForeignKey(err) {
					return errSubject
				}
				if err != nil {
					return err
				}
				if tag.RowsAffected() == 0 {
					return httpx.ErrVersion
				}
				v, err = ownMaterial(ctx, tx, me, in.ID)
				return err
			})
			return httpx.OK(v), err
		})

	type materialDeleteInput struct {
		MaterialPath
		Version int `query:"version" required:"true"`
	}
	huma.Register(s.api, s.writing("deleteMaterial", http.MethodDelete, "/materials/{id}", "Hapus materi beserta medianya"),
		func(ctx context.Context, in *materialDeleteInput) (*struct{}, error) {
			return nil, s.change(ctx, func(tx pgx.Tx, me string) error {
				if _, err := ownMaterial(ctx, tx, me, in.ID); err != nil {
					return err
				}
				tag, err := tx.Exec(ctx, `delete from materials where id = $1 and version = $2`, in.ID, in.Version)
				if err == nil && tag.RowsAffected() == 0 {
					err = httpx.ErrVersion
				}
				return err
			})
		})

	huma.Register(s.api, s.reading("downloadMaterial", "/materials/{id}/file", "Unduh file asli"),
		func(ctx context.Context, in *MaterialPath) (*httpx.File, error) {
			m, err := ownMaterial(ctx, s.pool, accounts.From(ctx).ID, in.ID)
			if err != nil {
				return nil, err
			}
			body, err := fileOf(ctx, s.pool, m)
			if err != nil {
				return nil, err
			}
			return httpx.Attachment(m.File.Name, m.File.Type, body), nil
		})

	type pageInput struct {
		MaterialPath
		Page int `path:"page" minimum:"1" maximum:"100"`
	}
	huma.Register(s.api, s.reading("previewMaterialPage", "/materials/{id}/pages/{page}", "Gambar satu halaman PDF"),
		func(ctx context.Context, in *pageInput) (*Picture, error) {
			me := accounts.From(ctx).ID
			if err := httpx.Limit(ctx, s.pool, "preview", me, 600, 15*time.Minute); err != nil {
				return nil, err
			}
			m, err := ownMaterial(ctx, s.pool, me, in.ID)
			if err != nil {
				return nil, err
			}
			if in.Page > m.Pages {
				return nil, errPage
			}
			// Waiting comes before loading, so requests in the queue hold no file in memory.
			done, err := s.pdfs.take(ctx, me)
			if err != nil {
				return nil, err
			}
			defer done()
			body, err := fileOf(ctx, s.pool, m)
			if err != nil {
				return nil, err
			}
			shot, err := pdf.Preview(body, in.Page)
			return pictureOf("image/jpeg", shot), err
		})
}

type MaterialPath struct {
	ID string `path:"id" format:"uuid"`
}

func fileOf(ctx context.Context, q db.Q, m Material) (body []byte, err error) {
	if m.File == nil {
		return nil, errMaterial
	}
	err = q.QueryRow(ctx, `select body from material_files where material_id = $1`, m.ID).Scan(&body)
	return body, err
}

type Picture struct {
	Type  string `header:"Content-Type"`
	Cache string `header:"Cache-Control"`
	Body  []byte
}

// pictureOf lets the browser keep a picture, because its address never points to another one.
func pictureOf(contentType string, body []byte) *Picture {
	return &Picture{Type: contentType, Cache: "private, max-age=86400, immutable", Body: body}
}

// sourceText returns the text of the chosen pages, or of the whole material when no page is named.
func sourceText(ctx context.Context, q db.Q, materialID string, pages []int) (text, problem string, err error) {
	if len(pages) == 0 {
		err = q.QueryRow(ctx, `select text, problem from materials where id = $1`, materialID).Scan(&text, &problem)
		return text, problem, err
	}
	var all []string
	if err = q.QueryRow(ctx, `select page_texts from material_files where material_id = $1`, materialID).Scan(&all); err != nil {
		return "", "", err
	}
	var chosen []string
	for i, page := range all {
		if slices.Contains(pages, i+1) {
			chosen = append(chosen, page)
		}
	}
	text = strings.TrimSpace(strings.Join(chosen, "\n\n"))
	switch {
	case text == "":
		return "", unreadable, nil
	case utf8.RuneCountInString(text) > pdf.TextLimit:
		return "", tooLong, nil
	}
	return text, "", nil
}

// usableText returns the chosen text, or tells the teacher why it cannot be used.
func usableText(ctx context.Context, q db.Q, materialID string, pages []int) (string, error) {
	text, problem, err := sourceText(ctx, q, materialID, pages)
	switch {
	case err != nil:
		return "", err
	case problem == tooLong:
		return "", errTooMuch
	case problem != "":
		return "", errUnreadable
	}
	return text, nil
}
