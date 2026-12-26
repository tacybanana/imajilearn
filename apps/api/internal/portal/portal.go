// Package portal is Ruang Kelas: a teacher shares work with one personal class, and students answer it behind a PIN.
package portal

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"fmt"
	"math/big"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/classroom"
	"github.com/tacybanana/imajilearn/apps/api/internal/config"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
)

type Service struct {
	pool *pgxpool.Pool
	cfg  config.Config
	api  huma.API
	acc  *accounts.Service
	bill *billing.Service
}

func New(cfg config.Config, pool *pgxpool.Pool, api huma.API, acc *accounts.Service, bill *billing.Service) *Service {
	return &Service{pool: pool, cfg: cfg, api: api, acc: acc, bill: bill}
}

func (s *Service) Register() {
	s.registerRoom()
	s.registerAssignments()
	s.registerGrading()
	s.registerSignIn()
	s.registerStudent()
}

func (s *Service) reading(id, path, summary string) huma.Operation {
	return httpx.Op(id, http.MethodGet, path, summary, s.acc.Require)
}

func (s *Service) writing(id, method, path, summary string) huma.Operation {
	return httpx.Op(id, method, path, summary, s.acc.Require, s.bill.RequireGuru)
}

var (
	errClosed     = httpx.Fail(http.StatusConflict, "PORTAL_NOT_OPENED", "Buka Ruang Kelas untuk kelas ini terlebih dahulu.")
	errNotice     = httpx.Fail(http.StatusUnprocessableEntity, "NOTICE_ACK_REQUIRED", "Centang pernyataan pemberitahuan sebelum membuka Ruang Kelas.")
	errStudent    = httpx.Fail(http.StatusNotFound, "STUDENT_NOT_FOUND", "Siswa tidak ditemukan.")
	errNoCodeLeft = errors.New("no free class code found")
)

// here is the day at the teacher's place. A student who left on this day or earlier is no longer active.
const here = `(now() at time zone a.timezone)::date`

type PortalStudent struct {
	ID         string `json:"id" format:"uuid"`
	RollNumber int    `json:"rollNumber"`
	Name       string `json:"name"`
	Active     bool   `json:"active"`
	PIN        string `json:"pin" enum:"NONE,ACTIVE,LOCKED,BLOCKED" doc:"LOCKED terbuka sendiri, BLOCKED hanya dibuka guru"`
	Sessions   int    `json:"sessions" doc:"Jumlah perangkat yang sedang masuk"`
}

type Portal struct {
	Code     string          `json:"code"`
	Open     bool            `json:"open"`
	Students []PortalStudent `json:"students"`
}

type Room struct {
	Portal      *Portal      `json:"portal" doc:"Null selama Ruang Kelas belum pernah dibuka"`
	Assignments []Assignment `json:"assignments" doc:"Terbaru lebih dulu"`
}

func portalOf(ctx context.Context, q db.Q, classroomID string) (*Portal, error) {
	v := new(Portal)
	err := q.QueryRow(ctx, `select code, open from portals where classroom_id = $1`, classroomID).Scan(&v.Code, &v.Open)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	rows, err := q.Query(ctx, `select s.id, s.roll_number, s.name, coalesce(s.left_on > `+here+`, true),
			case when p.student_id is null then 'NONE' when p.blocked then 'BLOCKED' when p.locked_until > now() then 'LOCKED' else 'ACTIVE' end,
			(select count(*) from student_sessions x where x.student_id = s.id and `+liveSession+`)
		from students s join classrooms c on c.id = s.classroom_id join accounts a on a.id = c.account_id left join student_pins p on p.student_id = s.id
		where c.id = $1 order by s.roll_number`, classroomID)
	if err != nil {
		return nil, err
	}
	v.Students, err = pgx.CollectRows(rows, pgx.RowToStructByPos[PortalStudent])
	return v, err
}

// changePortal runs one change to a portal that was opened before, and returns the new state.
func (s *Service) changePortal(ctx context.Context, classroomID string, fn func(tx pgx.Tx) error) (*httpx.Out[Portal], error) {
	var v *Portal
	err := accounts.Change(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) error {
		if _, err := classroom.Own(ctx, tx, me.ID, classroomID); err != nil {
			return err
		}
		// A sign-in holds this row shared, so none can slip past a change that ends sessions.
		tag, err := tx.Exec(ctx, `select 1 from portals where classroom_id = $1 for update`, classroomID)
		if err == nil && tag.RowsAffected() == 0 {
			err = errClosed
		}
		if err != nil {
			return err
		}
		if err := fn(tx); err != nil {
			return err
		}
		v, err = portalOf(ctx, tx, classroomID)
		return err
	})
	if err != nil {
		return nil, err
	}
	return httpx.OK(*v), nil
}

// codeLetters leaves out what a child mixes up on paper: 0 and O, 1, I and L.
const codeLetters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

func randomBelow(n int64) int64 {
	v, _ := rand.Int(rand.Reader, big.NewInt(n))
	return v.Int64()
}

// freeCode is followed by a write to a unique column, so two teachers can never end up with the same code.
func freeCode(ctx context.Context, q db.Q) (string, error) {
	for range 20 {
		code := make([]byte, 6)
		for i := range code {
			code[i] = codeLetters[randomBelow(int64(len(codeLetters)))]
		}
		var taken bool
		if err := q.QueryRow(ctx, `select exists (select 1 from portals where code = $1)`, string(code)).Scan(&taken); err != nil || !taken {
			return string(code), err
		}
	}
	return "", errNoCodeLeft
}

// pinHash is keyed, because every four-digit PIN could be tried within a moment on a leaked database.
func (s *Service) pinHash(studentID, pin string) []byte {
	h := hmac.New(sha256.New, []byte(s.cfg.StudentPINSecret))
	h.Write([]byte(studentID + ":" + pin))
	return h.Sum(nil)
}

type PINCard struct {
	StudentID  string `json:"studentId" format:"uuid"`
	RollNumber int    `json:"rollNumber"`
	Name       string `json:"name"`
	PIN        string `json:"pin"`
}

type PINCards struct {
	Portal Portal    `json:"portal"`
	Cards  []PINCard `json:"cards" doc:"PIN hanya dikirim satu kali"`
}

type RoomPath struct {
	ID string `path:"id" format:"uuid"`
}

func (s *Service) registerRoom() {
	huma.Register(s.api, s.reading("getRoom", "/classrooms/{id}/portal", "Ruang Kelas beserta tugasnya"),
		func(ctx context.Context, in *RoomPath) (*httpx.Out[Room], error) {
			var v Room
			err := accounts.Snapshot(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) (err error) {
				if _, err = classroom.Own(ctx, tx, me.ID, in.ID); err != nil {
					return err
				}
				if v.Portal, err = portalOf(ctx, tx, in.ID); err != nil {
					return err
				}
				v.Assignments, err = assignments(ctx, tx, in.ID)
				return err
			})
			return httpx.OK(v), err
		})

	type portalInput struct {
		RoomPath
		Body struct {
			Open   bool `json:"open"`
			Notice bool `json:"notice" doc:"Wajib benar saat pertama kali dibuka"`
		}
	}
	huma.Register(s.api, httpx.Op("openPortal", http.MethodPut, "/classrooms/{id}/portal", "Buka atau tutup Ruang Kelas. Menutup tidak butuh paket", s.acc.Require),
		func(ctx context.Context, in *portalInput) (*httpx.Out[Portal], error) {
			// Students can keep signing in after a plan ends, so the teacher has to stay able to stop that.
			if in.Body.Open {
				if err := billing.NeedGuru(ctx, s.pool, accounts.From(ctx).ID); err != nil {
					return nil, err
				}
			}
			var v *Portal
			err := accounts.Change(ctx, s.pool, func(tx pgx.Tx, me accounts.Account) error {
				if _, err := classroom.Own(ctx, tx, me.ID, in.ID); err != nil {
					return err
				}
				tag, err := tx.Exec(ctx, `update portals set open = $2 where classroom_id = $1`, in.ID, in.Body.Open)
				if err != nil {
					return err
				}
				if tag.RowsAffected() == 0 {
					if !in.Body.Notice {
						return errNotice
					}
					code, err := freeCode(ctx, tx)
					if err != nil {
						return err
					}
					if _, err := tx.Exec(ctx, `insert into portals (classroom_id, code, open) values ($1, $2, $3)`, in.ID, code, in.Body.Open); err != nil {
						return err
					}
				}
				v, err = portalOf(ctx, tx, in.ID)
				return err
			})
			if err != nil {
				return nil, err
			}
			return httpx.OK(*v), nil
		})

	huma.Register(s.api, s.writing("changePortalCode", http.MethodPost, "/classrooms/{id}/portal/code", "Ganti kode. Kode dan tautan lama langsung berhenti"),
		func(ctx context.Context, in *RoomPath) (*httpx.Out[Portal], error) {
			return s.changePortal(ctx, in.ID, func(tx pgx.Tx) error {
				code, err := freeCode(ctx, tx)
				if err != nil {
					return err
				}
				_, err = tx.Exec(ctx, `update portals set code = $2 where classroom_id = $1`, in.ID, code)
				return err
			})
		})

	signOut := httpx.Op("signOutStudents", http.MethodDelete, "/classrooms/{id}/portal/sessions", "Keluarkan semua siswa dari semua perangkat, juga tanpa paket", s.acc.Require)
	signOut.DefaultStatus = http.StatusOK
	huma.Register(s.api, signOut, func(ctx context.Context, in *RoomPath) (*httpx.Out[Portal], error) {
		return s.changePortal(ctx, in.ID, func(tx pgx.Tx) error {
			_, err := tx.Exec(ctx, `delete from student_sessions x using students s where s.id = x.student_id and s.classroom_id = $1`, in.ID)
			return err
		})
	})

	type pinInput struct {
		RoomPath
		Body struct {
			StudentIDs []string `json:"studentIds" maxItems:"60" format:"uuid" doc:"Siswa yang PIN-nya dibuat ulang. Kosong berarti hanya siswa yang belum punya PIN"`
		}
	}
	huma.Register(s.api, s.writing("issuePins", http.MethodPost, "/classrooms/{id}/portal/pins", "Terbitkan kartu PIN siswa"),
		func(ctx context.Context, in *pinInput) (*httpx.Out[PINCards], error) {
			v := PINCards{Cards: []PINCard{}}
			portal, err := s.changePortal(ctx, in.ID, func(tx pgx.Tx) (err error) {
				v.Cards, err = s.issue(ctx, tx, in.ID, in.Body.StudentIDs)
				return err
			})
			if err != nil {
				return nil, err
			}
			v.Portal = portal.Body
			return httpx.OK(v), nil
		})

	type unlockInput struct {
		RoomPath
		StudentID string `path:"studentId" format:"uuid"`
	}
	unlock := s.writing("unlockPin", http.MethodDelete, "/classrooms/{id}/portal/locks/{studentId}", "Buka PIN yang terkunci karena salah berulang kali")
	unlock.DefaultStatus = http.StatusOK
	huma.Register(s.api, unlock, func(ctx context.Context, in *unlockInput) (*httpx.Out[Portal], error) {
		return s.changePortal(ctx, in.ID, func(tx pgx.Tx) error {
			tag, err := tx.Exec(ctx, `update student_pins p set wrong = 0, locked_until = null, blocked = false from students s where s.id = p.student_id and s.id = $1 and s.classroom_id = $2`, in.StudentID, in.ID)
			if err == nil && tag.RowsAffected() == 0 {
				return errStudent
			}
			return err
		})
	})
}

// issue gives active students a new PIN: the named ones, or everyone who has none.
func (s *Service) issue(ctx context.Context, tx pgx.Tx, classroomID string, ids []string) ([]PINCard, error) {
	rows, err := tx.Query(ctx, `select s.id, s.roll_number, s.name, '' from students s join classrooms c on c.id = s.classroom_id join accounts a on a.id = c.account_id
		where c.id = $1 and coalesce(s.left_on > `+here+`, true)
			and case when cardinality($2::uuid[]) = 0 then not exists (select 1 from student_pins where student_id = s.id) else s.id = any($2::uuid[]) end
		order by s.roll_number`, classroomID, append([]string{}, ids...))
	if err != nil {
		return nil, err
	}
	cards, err := pgx.CollectRows(rows, pgx.RowToStructByPos[PINCard])
	if err != nil {
		return nil, err
	}
	if len(ids) > 0 && len(cards) != len(ids) {
		return nil, errStudent
	}
	for i := range cards {
		c := &cards[i]
		c.PIN = fmt.Sprintf("%04d", randomBelow(10_000))
		if _, err := tx.Exec(ctx, `insert into student_pins (student_id, hash) values ($1, $2)
			on conflict (student_id) do update set hash = excluded.hash, wrong = 0, locked_until = null, blocked = false`, c.StudentID, s.pinHash(c.StudentID, c.PIN)); err != nil {
			return nil, err
		}
		if _, err := tx.Exec(ctx, `delete from student_sessions where student_id = $1`, c.StudentID); err != nil {
			return nil, err
		}
	}
	return cards, nil
}
