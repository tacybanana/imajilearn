package studio

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/pdf"
)

const libraryPage = 10

var (
	errMedia      = httpx.Fail(http.StatusNotFound, "MEDIA_NOT_FOUND", "Media tidak ditemukan.")
	errPages      = httpx.FailField("pages", "Pilih halaman yang ada di dalam file.")
	errUnreadable = httpx.Fail(http.StatusConflict, "MATERIAL_UNREADABLE", "Teks pada bagian ini tidak terbaca. Pilih bagian lain atau isi teksnya.")
	errTooMuch    = httpx.Fail(http.StatusConflict, "MATERIAL_TOO_LONG", "Maksimal 40.000 karakter teks per pilihan. Kurangi halaman atau bagian.")
	errRedraws    = httpx.Fail(http.StatusConflict, "PICTURE_LIMIT", "Batas 3 kali buat ulang ilustrasi untuk media ini sudah tercapai.")
	errOff        = httpx.Fail(http.StatusServiceUnavailable, ai.Off, "Layanan AI belum aktif di aplikasi ini.")
)

// failures explains why a generation stopped, by the code that is kept with it.
var failures = map[string]string{
	ai.Off:         "Layanan AI belum aktif di aplikasi ini.",
	ai.Denied:      "Layanan AI belum dapat dipakai. Hubungi pengelola.",
	ai.Busy:        "Layanan AI sedang penuh. Coba lagi nanti.",
	ai.Unavailable: "Layanan AI belum dapat dihubungi. Coba lagi nanti.",
	ai.Refused:     "Materi ini belum dapat diproses oleh layanan AI.",
	ai.TooLong:     "Hasil AI terlalu panjang. Pilih bagian yang lebih sedikit.",
	ai.Invalid:     "Hasil AI belum sesuai. Coba buat lagi.",
	ai.Unknown:     "Status permintaan belum pasti. Hubungi pengelola sebelum membuat ulang.",
	interrupted:    "Pembuatan terhenti. Coba buat lagi.",
	noModel:        "Model interaktif untuk topik ini belum tersedia.",
}

const interrupted = "MEDIA_INTERRUPTED"

func failureText(code string) string {
	if text, ok := failures[code]; ok {
		return text
	}
	return failures[interrupted]
}

type MediaProblem struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

type MediaSource struct {
	ID      string `json:"id" format:"uuid"`
	Title   string `json:"title"`
	File    string `json:"file" doc:"Nama file, atau kosong untuk teks"`
	PDF     bool   `json:"pdf"`
	Subject string `json:"subject"`
}

type Media struct {
	ID          string        `json:"id" format:"uuid"`
	Kind        string        `json:"kind" enum:"reading,slides,visual,song"`
	Title       string        `json:"title"`
	Pages       []int         `json:"pages" doc:"Halaman PDF yang dipilih. Kosong berarti seluruh materi"`
	Status      string        `json:"status" enum:"draft,queued,running,ready,failed"`
	Done        int           `json:"done"`
	Total       int           `json:"total" doc:"0 selama jumlahnya belum diketahui"`
	Waiting     bool          `json:"waiting" doc:"Menunggu layanan AI sebelum mencoba lagi"`
	Problem     *MediaProblem `json:"problem"`
	UpdatedAt   time.Time     `json:"updatedAt"`
	GeneratedAt *time.Time    `json:"generatedAt"`
	Source      MediaSource   `json:"source"`
}

// MediaContent is what a reader sees, teacher or student. Only the field of its own kind is set.
type MediaContent struct {
	Reading  *Reading `json:"reading,omitempty"`
	Slides   *Slides  `json:"slides,omitempty"`
	Song     *Song    `json:"song,omitempty"`
	Visual   *Visual  `json:"visual,omitempty"`
	Pictures []bool   `json:"pictures" doc:"Urutan sama dengan bagian. Benar bila bagian itu punya gambar"`
}

type MediaDetail struct {
	Media
	MediaContent
	Redraws   int  `json:"redraws" doc:"Sisa kesempatan membuat ulang gambar"`
	Redrawing *int `json:"redrawing" doc:"Gambar yang sedang dibuat ulang"`
}

// redrawLimit is how many pictures of one media a teacher can have drawn again.
const redrawLimit = 3

const mediaSQL = `select m.id, m.kind, m.title, m.pages, m.status, m.done, m.total, m.status = 'queued' and m.run_after > now() and m.task = '',
		m.error, m.updated_at, m.generated_at, s.id, s.title, coalesce(s.file_name, ''), s.pages > 0, coalesce(j.name, '')
	from media m join materials s on s.id = m.material_id left join subjects j on j.id = s.subject_id where m.account_id = $1 `

func scanMedia(row pgx.CollectableRow) (v Media, err error) {
	var problem string
	err = row.Scan(&v.ID, &v.Kind, &v.Title, &v.Pages, &v.Status, &v.Done, &v.Total, &v.Waiting, &problem, &v.UpdatedAt, &v.GeneratedAt,
		&v.Source.ID, &v.Source.Title, &v.Source.File, &v.Source.PDF, &v.Source.Subject)
	if problem != "" {
		v.Problem = &MediaProblem{Code: problem, Message: failureText(problem)}
	}
	return v, err
}

func ownMedia(ctx context.Context, q db.Q, me, id string) (Media, error) {
	rows, err := q.Query(ctx, mediaSQL+`and m.id = $2`, me, id)
	if err != nil {
		return Media{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, scanMedia)
	if errors.Is(err, pgx.ErrNoRows) {
		err = errMedia
	}
	return v, err
}

// MediaOf returns media only for its owner, without the hints that are meant for the illustrator.
func MediaOf(ctx context.Context, q db.Q, me, id string) (v MediaDetail, err error) {
	if v.Media, err = ownMedia(ctx, q, me, id); err != nil {
		return v, err
	}
	v.Pictures = []bool{}
	if v.GeneratedAt == nil {
		return v, nil
	}
	var content json.RawMessage
	if err = q.QueryRow(ctx, `select content, $2 - redraws, array(select body is not null from media_pictures where media_id = m.id order by position),
			(select position from media_pictures where media_id = m.id and redraw limit 1) from media m where m.id = $1`, id, redrawLimit).
		Scan(&content, &v.Redraws, &v.Pictures, &v.Redrawing); err != nil {
		return v, err
	}
	switch v.Kind {
	case "reading":
		v.Reading = new(Reading)
		err = json.Unmarshal(content, v.Reading)
		for i := range v.Reading.Sections {
			v.Reading.Sections[i].Scene = ""
		}
	case "slides":
		v.Slides = new(Slides)
		err = json.Unmarshal(content, v.Slides)
		for i := range v.Slides.Slides {
			v.Slides.Slides[i].Scene = ""
		}
	case "visual":
		v.Visual = new(Visual)
		err = json.Unmarshal(content, v.Visual)
		for i := range v.Visual.Parts {
			v.Visual.Parts[i].Evidence = ""
		}
		for i := range v.Visual.Steps {
			v.Visual.Steps[i].Evidence = ""
		}
	case "song":
		v.Song = new(Song)
		if err = json.Unmarshal(content, v.Song); err != nil {
			return v, err
		}
		rows, queryErr := q.Query(ctx, `select position + 1, cues from media_songs where media_id = $1 order by position`, id)
		if queryErr != nil {
			return v, queryErr
		}
		v.Song.Versions, err = pgx.CollectRows(rows, pgx.RowToStructByPos[SongVersion])
	}
	return v, err
}

type MediaCounts struct {
	Drafts int `json:"drafts"`
	Ready  int `json:"ready"`
}

type mediaLibrary struct {
	Items  []Media     `json:"items"`
	Page   int         `json:"page"`
	Pages  int         `json:"pages"`
	Counts MediaCounts `json:"counts"`
}

type LibraryFilter struct {
	Kind       string `query:"kind" required:"true" enum:"reading,slides,visual,song"`
	Tab        string `query:"tab" enum:"all,drafts,ready" default:"all"`
	MaterialID string `query:"materialId" format:"uuid"`
	Search     string `query:"q" maxLength:"200"`
	Page       int    `query:"page" minimum:"1" maximum:"10000" default:"1"`
}

var likeEscape = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func library(ctx context.Context, q db.Q, me string, f LibraryFilter) (v mediaLibrary, err error) {
	const scope = ` and m.kind = $2 and not s.archived and ($3 = '' or s.id = $3::text::uuid)`
	if err = q.QueryRow(ctx, `select count(*) filter (where m.generated_at is null), count(m.generated_at)
		from media m join materials s on s.id = m.material_id where m.account_id = $1`+scope, me, f.Kind, f.MaterialID).Scan(&v.Counts.Drafts, &v.Counts.Ready); err != nil {
		return v, err
	}
	where := scope + ` and ($4 = 'all' or (m.generated_at is not null) = ($4 = 'ready')) and concat_ws(' ', m.title, s.title, s.file_name, j.name) ilike $5`
	args := []any{me, f.Kind, f.MaterialID, f.Tab, "%" + likeEscape.Replace(strings.TrimSpace(f.Search)) + "%"}
	var total int
	if err = q.QueryRow(ctx, `select count(*) from media m join materials s on s.id = m.material_id left join subjects j on j.id = s.subject_id where m.account_id = $1`+where, args...).Scan(&total); err != nil {
		return v, err
	}
	v.Pages = max(1, (total+libraryPage-1)/libraryPage)
	v.Page = min(f.Page, v.Pages)
	rows, err := q.Query(ctx, mediaSQL+where+` order by coalesce(m.generated_at, m.updated_at) desc, m.id limit $6 offset $7`, append(args, libraryPage, (v.Page-1)*libraryPage)...)
	if err != nil {
		return v, err
	}
	v.Items, err = pgx.CollectRows(rows, scanMedia)
	return v, err
}

// choose turns picked pages into the form that is stored: sorted, without repeats, and empty for the whole file.
func choose(pages []int, count int) ([]int, error) {
	out := slices.Clone(pages)
	slices.Sort(out)
	out = slices.Compact(out)
	if len(out) > 0 && (out[0] < 1 || out[len(out)-1] > count) {
		return nil, errPages
	}
	if len(out) == count {
		out = nil
	}
	return append([]int{}, out...), nil
}

// labelOf names a choice of pages after the chapter it covers, until the generated title replaces it.
func labelOf(m Material, sections []pdf.Section, pages []int) string {
	if len(pages) == 0 {
		return m.Title
	}
	first, last := pages[0], pages[len(pages)-1]
	if last-first+1 == len(pages) {
		for _, s := range sections {
			if s.First == first && s.Last == last && s.Title != "" {
				return oneLine(s.Title, 120)
			}
		}
	}
	return m.Title
}

func (s *Service) registerMedia() {
	huma.Register(s.api, s.reading("listMedia", "/media", "Draf dan riwayat satu jenis media"),
		func(ctx context.Context, in *LibraryFilter) (*httpx.Out[mediaLibrary], error) {
			v, err := library(ctx, s.pool, accounts.From(ctx).ID, *in)
			return httpx.OK(v), err
		})

	type draftInput struct {
		Body struct {
			MaterialID string `json:"materialId" format:"uuid"`
			Kind       string `json:"kind" enum:"reading,slides,visual,song"`
			Pages      []int  `json:"pages" maxItems:"100"`
		}
	}
	huma.Register(s.api, s.writing("draftMedia", http.MethodPost, "/media", "Siapkan draf untuk materi dan halaman yang dipilih"),
		func(ctx context.Context, in *draftInput) (*httpx.Out[Media], error) {
			if err := httpx.Limit(ctx, s.pool, "draft", accounts.From(ctx).ID, 200, time.Hour); err != nil {
				return nil, err
			}
			var v Media
			err := s.change(ctx, func(tx pgx.Tx, me string) error {
				m, err := ownMaterial(ctx, tx, me, in.Body.MaterialID)
				if err != nil {
					return err
				}
				if m.Archived {
					return errArchived
				}
				pages, err := choose(in.Body.Pages, m.Pages)
				if err != nil {
					return err
				}
				var sections []pdf.Section
				if err := tx.QueryRow(ctx, `select sections from materials where id = $1`, m.ID).Scan(&sections); err != nil {
					return err
				}
				var id string
				if err := tx.QueryRow(ctx, `insert into media (account_id, material_id, kind, pages, title) values ($1, $2, $3, $4, $5)
					on conflict (material_id, kind, pages) do update set updated_at = case when media.status = 'draft' then now() else media.updated_at end returning id`, me, m.ID, in.Body.Kind, pages, labelOf(m, sections, pages)).Scan(&id); err != nil {
					return err
				}
				v, err = ownMedia(ctx, tx, me, id)
				return err
			})
			return httpx.OK(v), err
		})

	type MediaPath struct {
		ID string `path:"id" format:"uuid"`
	}
	huma.Register(s.api, s.reading("getMedia", "/media/{id}", "Isi media, atau kemajuannya selama dibuat"),
		func(ctx context.Context, in *MediaPath) (*httpx.Out[MediaDetail], error) {
			v, err := MediaOf(ctx, s.pool, accounts.From(ctx).ID, in.ID)
			return httpx.OK(v), err
		})

	huma.Register(s.api, s.writing("generateMedia", http.MethodPost, "/media/{id}/generation", "Mulai membuat media. Permintaan ulang tidak membuatnya dua kali"),
		func(ctx context.Context, in *MediaPath) (*httpx.Out[Media], error) {
			var v Media
			err := s.change(ctx, func(tx pgx.Tx, me string) (err error) {
				var materialID string
				var archived bool
				err = tx.QueryRow(ctx, `select m.material_id, s.archived from media m join materials s on s.id = m.material_id where m.id = $1 and m.account_id = $2 for update of m`,
					in.ID, me).Scan(&materialID, &archived)
				if errors.Is(err, pgx.ErrNoRows) {
					return errMedia
				}
				if err != nil {
					return err
				}
				if v, err = ownMedia(ctx, tx, me, in.ID); err != nil || (v.Status != "draft" && v.Status != "failed") {
					return err
				}
				if archived {
					return errArchived
				}
				if s.kit == nil || v.Kind == "song" && s.kit.Musician == nil {
					return errOff
				}
				if _, err := usableText(ctx, tx, materialID, v.Pages); err != nil {
					return err
				}
				unit, err := ai.Reserve(ctx, tx, me, v.Kind)
				if err != nil {
					return err
				}
				if _, err = tx.Exec(ctx, `update media set status = 'queued', error = '', tries = 0, run_after = now(), updated_at = now(), unit_id = $2 where id = $1`, in.ID, unit); err != nil {
					return err
				}
				v, err = ownMedia(ctx, tx, me, in.ID)
				return err
			})
			if err == nil {
				s.nudge()
			}
			return httpx.OK(v), err
		})

	type PicturePath struct {
		MediaPath
		Position int `path:"position" minimum:"0" maximum:"1000"`
	}
	huma.Register(s.api, s.reading("getMediaPicture", "/media/{id}/pictures/{position}", "Gambar satu bagian"),
		func(ctx context.Context, in *PicturePath) (*Picture, error) {
			return PictureOf(ctx, s.pool, accounts.From(ctx).ID, in.ID, in.Position)
		})

	huma.Register(s.api, s.writing("redrawMediaPicture", http.MethodPost, "/media/{id}/pictures/{position}/redraw", "Buat ulang satu gambar. Gambar lama tetap tampil sampai gantinya selesai"),
		func(ctx context.Context, in *PicturePath) (*httpx.Out[Media], error) {
			var v Media
			err := s.change(ctx, func(tx pgx.Tx, me string) (err error) {
				var used int
				var archived, drawn bool
				err = tx.QueryRow(ctx, `select m.redraws, s.archived, exists (select 1 from media_pictures where media_id = m.id and position = $3 and body is not null)
					from media m join materials s on s.id = m.material_id where m.id = $1 and m.account_id = $2 and m.generated_at is not null for update of m`,
					in.ID, me, in.Position).Scan(&used, &archived, &drawn)
				if errors.Is(err, pgx.ErrNoRows) || err == nil && !drawn {
					return errMedia
				}
				if err != nil {
					return err
				}
				if v, err = ownMedia(ctx, tx, me, in.ID); err != nil || v.Status != "ready" {
					return err
				}
				switch {
				case archived:
					return errArchived
				case s.kit == nil || len(s.kit.Painters) == 0:
					return errOff
				case used >= redrawLimit:
					return errRedraws
				}
				unit, err := ai.Reserve(ctx, tx, me, "illustration")
				if err != nil {
					return err
				}
				if _, err = tx.Exec(ctx, `update media_pictures set redraw = true, task = '', painter = 0 where media_id = $1 and position = $2`, in.ID, in.Position); err != nil {
					return err
				}
				if _, err = tx.Exec(ctx, `update media set status = 'queued', error = '', tries = 0, run_after = now(), redraws = redraws + 1, unit_id = $2 where id = $1`, in.ID, unit); err != nil {
					return err
				}
				v, err = ownMedia(ctx, tx, me, in.ID)
				return err
			})
			if err == nil {
				s.nudge()
			}
			return httpx.OK(v), err
		})

	type SongPath struct {
		MediaPath
		Number int `path:"number" minimum:"1" maximum:"8"`
	}
	song := s.reading("getMediaSong", "/media/{id}/songs/{number}", "Rekaman satu versi lagu. Mendukung permintaan sebagian")
	song.Responses = SongResponse()
	huma.Register(s.api, song, func(ctx context.Context, in *SongPath) (*huma.StreamResponse, error) {
		return SongOf(ctx, s.pool, accounts.From(ctx).ID, in.ID, in.Number)
	})
}

// SongResponse describes a recording in the contract.
func SongResponse() map[string]*huma.Response {
	return map[string]*huma.Response{"200": {Description: "Rekaman MP3", Content: map[string]*huma.MediaType{"audio/mpeg": {Schema: &huma.Schema{Type: "string", Format: "binary"}}}}}
}

// PictureOf and SongOf serve the files of media that belongs to the given teacher.
func PictureOf(ctx context.Context, q db.Q, owner, mediaID string, position int) (*Picture, error) {
	var body []byte
	err := q.QueryRow(ctx, `select p.body from media_pictures p join media m on m.id = p.media_id
		where m.id = $1 and m.account_id = $2 and p.position = $3 and p.body is not null`, mediaID, owner, position).Scan(&body)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, errMedia
	}
	if err != nil {
		return nil, err
	}
	return pictureOf(ai.PictureType(body), body), nil
}

func SongOf(ctx context.Context, q db.Q, owner, mediaID string, number int) (*huma.StreamResponse, error) {
	var body []byte
	err := q.QueryRow(ctx, `select v.body from media_songs v join media m on m.id = v.media_id
		where m.id = $1 and m.account_id = $2 and v.position = $3 and v.body is not null`, mediaID, owner, number-1).Scan(&body)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, errMedia
	}
	if err != nil {
		return nil, err
	}
	return httpx.Playable("audio/mpeg", body), nil
}
