package studio

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"reflect"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/ai"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

var errIncomplete = httpx.Fail(http.StatusConflict, "DOCUMENT_INCOMPLETE", "Lengkapi isinya terlebih dahulu.")

// CopiedMedia is finished media inside a copy. Its files are named after its place in the list.
type CopiedMedia struct {
	Kind  string `json:"kind" enum:"reading,slides,visual,song"`
	Title string `json:"title"`
	Pages []int  `json:"pages"`
	MediaContent
}

// Copy is a piece of work as it was at one moment. It holds no source text that its author did not mean to hand over.
type Copy struct {
	Kind      string        `json:"kind" enum:"MATERIAL,LKPD,EXAM"`
	Title     string        `json:"title"`
	Subject   string        `json:"subject"`
	Grade     int           `json:"grade" doc:"0 bila tidak dicantumkan"`
	Text      string        `json:"text" doc:"Teks materi"`
	Media     []CopiedMedia `json:"media"`
	Worksheet *Worksheet    `json:"worksheet,omitempty"`
	Exam      *Exam         `json:"exam,omitempty"`
}

type CopyFile struct {
	Name string
	Body []byte
}

const worksheetPicture = "picture"

func pictureName(media, position int) string { return fmt.Sprintf("%d-picture-%d", media, position) }
func songName(media, number int) string      { return fmt.Sprintf("%d-song-%d", media, number) }

// FilesLimit is how many bytes of pictures and songs one copy may hold.
const FilesLimit = 25 << 20

var ErrTooLarge = httpx.Fail(http.StatusRequestEntityTooLarge, "SUBMISSION_TOO_LARGE", "Gambar dan audio terlalu besar untuk satu pengajuan.")

// Freeze copies work of its owner. mediaID limits a material to one media with the text it was made from.
// Without files, pictures and songs of a material stay behind. A worksheet always keeps its picture, because it is useless without.
func Freeze(ctx context.Context, tx pgx.Tx, owner, kind, id, mediaID string, files bool) (Copy, []CopyFile, error) {
	switch kind {
	case "EXAM":
		return freezeExam(ctx, tx, owner, id)
	case "LKPD":
		return freezeWorksheet(ctx, tx, owner, id)
	}
	return freezeMaterial(ctx, tx, owner, id, mediaID, files)
}

func freezeExam(ctx context.Context, tx pgx.Tx, owner, id string) (Copy, []CopyFile, error) {
	v, err := exams.own(ctx, tx, owner, id, `for share`)
	switch {
	case err != nil:
		return Copy{}, nil, err
	case v.Status == "queued" || v.Status == "running":
		return Copy{}, nil, errWorking
	case slices.ContainsFunc(v.Body.Questions, ExamQuestion.blank):
		return Copy{}, nil, errIncomplete
	}
	v.Body.Summary = ""
	return Copy{Kind: "EXAM", Title: v.Title, Subject: v.Subject, Grade: v.Grade, Media: []CopiedMedia{}, Exam: &v.Body}, nil, nil
}

func freezeWorksheet(ctx context.Context, tx pgx.Tx, owner, id string) (Copy, []CopyFile, error) {
	v, err := worksheets.own(ctx, tx, owner, id, `for share`)
	switch {
	case err != nil:
		return Copy{}, nil, err
	case v.Status == "queued" || v.Status == "running":
		return Copy{}, nil, errWorking
	case !v.Body.written():
		return Copy{}, nil, errIncomplete
	}
	rows, err := tx.Query(ctx, `select $2::text, body from document_pictures where document_id = $1 and body is not null`, id, worksheetPicture)
	if err != nil {
		return Copy{}, nil, err
	}
	files, err := pgx.CollectRows(rows, pgx.RowToStructByPos[CopyFile])
	return Copy{Kind: "LKPD", Title: v.Title, Subject: v.Subject, Grade: v.Grade, Media: []CopiedMedia{}, Worksheet: &v.Body}, files, err
}

func freezeMaterial(ctx context.Context, tx pgx.Tx, owner, id, mediaID string, files bool) (c Copy, out []CopyFile, err error) {
	m, err := ownMaterial(ctx, tx, owner, id)
	if err != nil {
		return c, nil, err
	}
	c = Copy{Kind: "MATERIAL", Title: m.Title, Media: []CopiedMedia{}}
	if m.SubjectID != nil {
		if err = tx.QueryRow(ctx, `select name from subjects where id = $1`, m.SubjectID).Scan(&c.Subject); err != nil {
			return c, nil, err
		}
	}
	rows, err := tx.Query(ctx, `select id from media where material_id = $1 and generated_at is not null and ($2 = '' or id::text = $2) order by kind, pages, id for share`, id, mediaID)
	if err != nil {
		return c, nil, err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return c, nil, err
	}
	if mediaID != "" && len(ids) == 0 {
		return c, nil, errMedia
	}
	if files {
		// Measured before anything is loaded, because all media of one material together can be very large.
		var size int64
		if err := tx.QueryRow(ctx, `select coalesce((select sum(octet_length(body)) from media_pictures where media_id::text = any($1)), 0)
			+ coalesce((select sum(octet_length(body)) from media_songs where media_id::text = any($1)), 0)`, ids).Scan(&size); err != nil {
			return c, nil, err
		}
		if size > FilesLimit {
			return c, nil, ErrTooLarge
		}
	}
	pages := []int{}
	for _, one := range ids {
		media, err := MediaOf(ctx, tx, owner, one)
		if err != nil {
			return c, nil, err
		}
		if !files && media.Kind == "song" {
			continue
		}
		if mediaID != "" {
			c.Title, pages = media.Title, media.Pages
		}
		if files {
			rows, err := tx.Query(ctx, `select format('%s-picture-%s', $2::int, position), body from media_pictures where media_id = $1 and body is not null
				union all select format('%s-song-%s', $2::int, position + 1), body from media_songs where media_id = $1 and body is not null`, one, len(c.Media))
			if err != nil {
				return c, nil, err
			}
			more, err := pgx.CollectRows(rows, pgx.RowToStructByPos[CopyFile])
			if err != nil {
				return c, nil, err
			}
			out = append(out, more...)
		} else {
			media.Pictures = []bool{}
		}
		c.Media = append(c.Media, CopiedMedia{Kind: media.Kind, Title: media.Title, Pages: media.Pages, MediaContent: media.MediaContent})
	}
	c.Text, _, err = sourceText(ctx, tx, id, pages)
	if err == nil && c.Text == "" && len(c.Media) == 0 {
		err = errUnreadable
	}
	return c, out, err
}

// BlueprintComplete tells whether every question of an exam has what its blueprint lists.
func (c Copy) BlueprintComplete() bool {
	return c.Exam != nil && len(c.Exam.Questions) > 0 && !slices.ContainsFunc(c.Exam.Questions, func(q ExamQuestion) bool {
		return strings.TrimSpace(q.Indicator) == "" || q.Form == "essay" && strings.TrimSpace(q.Rubric) == ""
	})
}

// Adopt gives another teacher work of their own that starts as this copy, and returns its ID.
func (c Copy) Adopt(ctx context.Context, tx pgx.Tx, me string, files []CopyFile) (string, error) {
	id, now := uuid.NewString(), time.Now()
	info := DocumentInfo{ID: id, Title: oneLine(c.Title, 120), Subject: c.Subject, Grade: max(1, c.Grade), GeneratedAt: &now, Sources: []DocumentSource{{Title: oneLine(c.Title, 120), Pages: []int{}}}}
	switch c.Kind {
	case "EXAM":
		if err := exams.room(ctx, tx, me, id); err != nil {
			return "", err
		}
		body := *c.Exam
		for i := range body.Questions {
			body.Questions[i].ID = uuid.NewString()
		}
		info.Sources = []DocumentSource{}
		return id, exams.insert(ctx, tx, me, &Document[Exam]{DocumentInfo: info, Body: body}, []string{})
	case "LKPD":
		if err := worksheets.room(ctx, tx, me, id); err != nil {
			return "", err
		}
		// Generating again needs a source. The author's own stays private, so the shared words take its place.
		var words []string
		collectText(reflect.ValueOf(*c.Worksheet), &words)
		if err := worksheets.insert(ctx, tx, me, &Document[Worksheet]{DocumentInfo: info, Body: *c.Worksheet}, []string{cutRunes(strings.Join(words, "\n"), 40_000)}); err != nil {
			return "", err
		}
		for _, f := range files {
			if _, err := tx.Exec(ctx, `insert into document_pictures (document_id, prompt, body) values ($1, '', $2)`, id, f.Body); err != nil {
				return "", err
			}
		}
		return id, nil
	}
	if _, err := tx.Exec(ctx, `select 1 from accounts where id = $1 for no key update`, me); err != nil {
		return "", err
	}
	var n int
	if err := tx.QueryRow(ctx, `select count(*) from materials where account_id = $1`, me).Scan(&n); err != nil {
		return "", err
	}
	if n >= materialLimit {
		return "", errMaterialLimit
	}
	if _, err := tx.Exec(ctx, `insert into materials (id, account_id, title, text) values ($1, $2, $3, $4)`, id, me, info.Title, c.Text); err != nil {
		return "", err
	}
	for _, m := range c.Media {
		content, err := json.Marshal(map[string]any{"reading": m.Reading, "slides": m.Slides, "visual": m.Visual}[m.Kind])
		if err != nil {
			return "", err
		}
		if _, err := tx.Exec(ctx, `insert into media (account_id, material_id, kind, pages, title, status, content, generated_at) values ($1, $2, $3, $4, $5, 'ready', $6, now())`,
			me, id, m.Kind, m.Pages, m.Title, content); err != nil {
			return "", err
		}
	}
	return id, nil
}

// collectText walks through everything a worksheet says.
func collectText(v reflect.Value, out *[]string) {
	switch v.Kind() {
	case reflect.String:
		if text := strings.TrimSpace(v.String()); text != "" {
			*out = append(*out, text)
		}
	case reflect.Pointer:
		if !v.IsNil() {
			collectText(v.Elem(), out)
		}
	case reflect.Slice:
		for i := range v.Len() {
			collectText(v.Index(i), out)
		}
	case reflect.Struct:
		for i := range v.NumField() {
			if name := v.Type().Field(i).Name; name != "ID" && name != "Grid" && name != "Type" && name != "Template" && name != "Difficulty" && name != "Picture" {
				collectText(v.Field(i), out)
			}
		}
	}
}

// FrozenFile serves a file of a copy: a picture, or a recording that answers partial requests.
func FrozenFile(ctx context.Context, q db.Q, copyID, name string) (contentType string, body []byte, err error) {
	if err = q.QueryRow(ctx, `select body from frozen_files where copy_id = $1 and name = $2`, copyID, name).Scan(&body); err != nil {
		return "", nil, err
	}
	if strings.Contains(name, "-song-") {
		return "audio/mpeg", body, nil
	}
	return ai.PictureType(body), body, nil
}
