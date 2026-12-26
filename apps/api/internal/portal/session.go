package portal

import (
	"context"
	"crypto/hmac"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/secret"
)

const (
	sessionCookie   = "student_session"
	sessionLifetime = 30 * 24 * time.Hour
	devices         = 3
	pinTries        = 5
	pinBlock        = 10
	pinPause        = 15 * time.Minute
	attemptIn       = 15 * time.Minute
	// Wrong PINs in one class: from one connection, which a whole school may share, and from everywhere.
	wrongPerIP    = 60
	wrongPerClass = 300
	// Codes that do not exist, from one connection. Guessing the 887 million codes stays hopeless, while a school behind one address
	// is not shut out by a few dozen typing errors.
	wrongCodes  = 600
	liveSession = `x.expires_at > now() and x.last_seen_at > now() - interval '7 days'`
)

var (
	errCode     = httpx.Fail(http.StatusNotFound, "PORTAL_NOT_FOUND", "Kode kelas tidak ditemukan atau sedang ditutup.")
	errSession  = httpx.Fail(http.StatusUnauthorized, "STUDENT_SESSION_REQUIRED", "Masuk dengan PIN untuk melanjutkan.")
	errShut     = httpx.Fail(http.StatusForbidden, "CLASSROOM_CLOSED", "Ruang Kelas sedang ditutup guru.")
	errLeft     = httpx.Fail(http.StatusForbidden, "STUDENT_LEFT", "Kamu sudah tidak terdaftar di kelas ini.")
	errPIN      = httpx.Fail(http.StatusUnauthorized, "PIN_INVALID", "PIN salah. Periksa kembali kartu dari guru.")
	errPINBlock = httpx.Fail(http.StatusLocked, "PIN_BLOCKED", "PIN terkunci. Minta guru membukanya.")
)

func errPINPause(left time.Duration) error {
	return httpx.Fail(http.StatusLocked, "PIN_LOCKED", "PIN terkunci sementara. Coba lagi nanti.").WithCount(max(1, int((left+time.Minute-1)/time.Minute)))
}

// pupil is the signed-in student, with the class and the teacher the work belongs to.
type pupil struct {
	id, name, classroomID, teacherID string
	// secret keeps a shuffled worksheet from being put back in order with the public ID of its task.
	secret  string
	session StudentSession
}

type RosterEntry struct {
	ID         string `json:"id" format:"uuid"`
	RollNumber int    `json:"rollNumber"`
	Name       string `json:"name" doc:"Nama pendek, misalnya Budi S."`
}

type StudentSession struct {
	Student   RosterEntry `json:"student"`
	Classroom string      `json:"classroom" doc:"Nama kelas"`
	Code      string      `json:"code"`
}

type Roster struct {
	Classroom string        `json:"classroom" doc:"Nama kelas"`
	Code      string        `json:"code"`
	Students  []RosterEntry `json:"students"`
}

// shortName is the only form of a name that anyone with the code can see.
func shortName(name string) string {
	words := strings.Fields(name)
	if len(words) < 2 {
		return strings.Join(words, "")
	}
	return words[0] + " " + string(unicode.ToUpper([]rune(words[1])[0])) + "."
}

type pupilKey struct{}

func pupilFrom(ctx context.Context) pupil {
	p, _ := ctx.Value(pupilKey{}).(pupil)
	return p
}

// requireStudent lets in a student whose class is open. An adult session never counts here, and a student session opens nothing else.
func (s *Service) requireStudent(ctx huma.Context, next func(huma.Context)) {
	token := ""
	if c, err := huma.ReadCookie(ctx, accounts.CookieName(s.cfg, sessionCookie)); err == nil {
		token = c.Value
	}
	p, err := s.authenticate(ctx.Context(), token)
	if err != nil {
		httpx.Reject(s.api, ctx, err)
		return
	}
	next(huma.WithValue(ctx, pupilKey{}, p))
}

func (s *Service) authenticate(ctx context.Context, token string) (p pupil, err error) {
	if token == "" {
		return p, errSession
	}
	var open, active, stale bool
	hash, v := secret.Hash(token), &p.session
	err = s.pool.QueryRow(ctx, `select s.id, s.name, s.roll_number, c.id, c.name, c.account_id, p.code, p.open, coalesce(s.left_on > `+here+`, true), x.last_seen_at < now() - interval '5 minutes'
		from student_sessions x join students s on s.id = x.student_id join classrooms c on c.id = s.classroom_id join accounts a on a.id = c.account_id join portals p on p.classroom_id = c.id
		where x.token_hash = $1 and `+liveSession, hash).
		Scan(&p.id, &p.name, &v.Student.RollNumber, &p.classroomID, &v.Classroom, &p.teacherID, &v.Code, &open, &active, &stale)
	p.secret = s.cfg.StudentPINSecret
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return p, errSession
	case err != nil:
		return p, err
	case !active:
		return p, errLeft
	case !open:
		return p, errShut
	}
	v.Student.ID, v.Student.Name = p.id, shortName(p.name)
	if stale {
		_, err = s.pool.Exec(ctx, `update student_sessions set last_seen_at = now() where token_hash = $1`, hash)
	}
	return p, err
}

type SessionCookie struct {
	Host  string `cookie:"__Host-student_session"`
	Plain string `cookie:"student_session"`
}

func (s *Service) token(c SessionCookie) string {
	if s.cfg.Secure() {
		return c.Host
	}
	return c.Plain
}

type sessionOutput struct {
	SetCookie http.Cookie `header:"Set-Cookie"`
	Body      StudentSession
}

// CodePath is exported because Huma skips embedded structs with unexported names.
type CodePath struct {
	Code string `path:"code" pattern:"^[A-HJKMNP-Z2-9]{6}$"`
}

func (s *Service) openRoom(ctx context.Context, code string) (classroomID string, v Roster, err error) {
	v.Code = code
	// Counted before the lookup and given back for a real code, so that only wrong ones use it up.
	ip := httpx.ClientFrom(ctx).IP
	if err := httpx.Limit(ctx, s.pool, "room-miss", ip, wrongCodes, attemptIn); err != nil {
		return "", v, err
	}
	err = s.pool.QueryRow(ctx, `select c.id, c.name from portals p join classrooms c on c.id = p.classroom_id where p.code = $1 and p.open`, code).Scan(&classroomID, &v.Classroom)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", v, errCode
	}
	if err == nil {
		err = httpx.GiveBack(ctx, s.pool, "room-miss", ip)
	}
	return classroomID, v, err
}

func (s *Service) registerSignIn() {
	huma.Register(s.api, httpx.Op("getRoster", http.MethodGet, "/rooms/{code}", "Daftar nama pendek untuk memilih diri sendiri", httpx.Public),
		func(ctx context.Context, in *CodePath) (*httpx.Out[Roster], error) {
			id, v, err := s.openRoom(ctx, in.Code)
			if err != nil {
				return nil, err
			}
			// One connection cannot use up what the whole class needs to open the sign-in page.
			if err := httpx.Limit(ctx, s.pool, "room-ip", id+"|"+httpx.ClientFrom(ctx).IP, 300, attemptIn); err != nil {
				return nil, err
			}
			if err := httpx.Limit(ctx, s.pool, "room", id, 3000, attemptIn); err != nil {
				return nil, err
			}
			rows, err := s.pool.Query(ctx, `select s.id, s.roll_number, s.name from students s join classrooms c on c.id = s.classroom_id join accounts a on a.id = c.account_id
				where c.id = $1 and coalesce(s.left_on > `+here+`, true) order by s.roll_number`, id)
			if err != nil {
				return nil, err
			}
			v.Students, err = pgx.CollectRows(rows, pgx.RowToStructByPos[RosterEntry])
			for i := range v.Students {
				v.Students[i].Name = shortName(v.Students[i].Name)
			}
			return httpx.OK(v), err
		})

	type signInInput struct {
		CodePath
		SessionCookie
		Body struct {
			StudentID string `json:"studentId" format:"uuid"`
			PIN       string `json:"pin" pattern:"^[0-9]{4}$"`
		}
	}
	huma.Register(s.api, httpx.Op("signInStudent", http.MethodPost, "/rooms/{code}/session", "Masuk dengan nama dan PIN", httpx.Public),
		func(ctx context.Context, in *signInInput) (*sessionOutput, error) {
			id, room, err := s.openRoom(ctx, in.Code)
			if err != nil {
				return nil, err
			}
			token := secret.New()
			var student RosterEntry
			var refused error
			err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) (err error) {
				student, refused, err = s.signIn(ctx, tx, id, in.Code, in.Body.StudentID, in.Body.PIN)
				if err != nil || refused != nil {
					return err
				}
				if _, err := tx.Exec(ctx, `delete from student_sessions where token_hash = $1`, secret.Hash(s.token(in.SessionCookie))); err != nil {
					return err
				}
				if _, err := tx.Exec(ctx, `insert into student_sessions (token_hash, student_id, expires_at) values ($1, $2, now() + $3::interval)`, secret.Hash(token), student.ID, sessionLifetime); err != nil {
					return err
				}
				_, err = tx.Exec(ctx, `delete from student_sessions where token_hash in
					(select token_hash from student_sessions where student_id = $1 order by created_at desc, token_hash offset $2)`, student.ID, devices)
				return err
			})
			// A refusal is returned only now, after the wrong try was counted and committed.
			if err == nil {
				err = refused
			}
			if err != nil {
				return nil, err
			}
			return &sessionOutput{SetCookie: accounts.Cookie(s.cfg, sessionCookie, token, sessionLifetime), Body: StudentSession{Student: student, Classroom: room.Classroom, Code: room.Code}}, nil
		})

	type meOutput struct{ Body StudentSession }
	huma.Register(s.api, httpx.Op("getStudentSession", http.MethodGet, "/student/session", "Siswa yang sedang masuk", s.requireStudent),
		func(ctx context.Context, _ *struct{}) (*meOutput, error) {
			return &meOutput{Body: pupilFrom(ctx).session}, nil
		})

	type signedOut struct {
		SetCookie http.Cookie `header:"Set-Cookie"`
		Clear     string      `header:"Clear-Site-Data"`
	}
	huma.Register(s.api, httpx.Op("signOutStudent", http.MethodDelete, "/student/session", "Keluar dari perangkat ini", httpx.Public),
		func(ctx context.Context, in *SessionCookie) (*signedOut, error) {
			_, err := s.pool.Exec(ctx, `delete from student_sessions where token_hash = $1`, secret.Hash(s.token(*in)))
			return &signedOut{SetCookie: accounts.Cookie(s.cfg, sessionCookie, "", 0), Clear: accounts.ClearCache}, err
		})
}

// signIn checks one PIN. refused is what to tell the student, while err undoes everything.
func (s *Service) signIn(ctx context.Context, tx pgx.Tx, classroomID, code, studentID, pin string) (v RosterEntry, refused, err error) {
	var active, blocked bool
	var hash []byte
	var wrong int
	var left time.Duration
	// The shared lock on the portal orders this against a teacher who signs everyone out. The code is checked again under it.
	err = tx.QueryRow(ctx, `select s.id, s.roll_number, s.name, coalesce(s.left_on > `+here+`, true), p.hash, p.wrong, p.blocked, coalesce(p.locked_until - now(), '0')
		from student_pins p join students s on s.id = p.student_id join portals r on r.classroom_id = s.classroom_id join classrooms c on c.id = s.classroom_id join accounts a on a.id = c.account_id
		where s.id = $1 and s.classroom_id = $2 and r.code = $3 and r.open for update of p for share of r`, studentID, classroomID, code).
		Scan(&v.ID, &v.RollNumber, &v.Name, &active, &hash, &wrong, &blocked, &left)
	v.Name = shortName(v.Name)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return v, errPIN, nil
	case err != nil:
		return v, nil, err
	case !active:
		return v, errLeft, nil
	case blocked:
		return v, errPINBlock, nil
	case left > 0:
		return v, errPINPause(left), nil
	}
	// Every try is counted before the PIN is compared, so tries at the same moment cannot pass the limits together, and a right PIN
	// takes its count back. A full connection stops before the class is counted, and the order is fixed, because two sign-ins that
	// locked the counters the other way round would block each other.
	counters := []struct {
		scope, subject string
		max            int
	}{{"room-pin-ip", classroomID + "|" + httpx.ClientFrom(ctx).IP, wrongPerIP}, {"room-pin", classroomID, wrongPerClass}}
	for _, c := range counters {
		if err := httpx.Limit(ctx, tx, c.scope, c.subject, c.max, attemptIn); errors.Is(err, httpx.ErrTooMany) {
			return v, err, nil
		} else if err != nil {
			return v, nil, err
		}
	}
	if hmac.Equal(hash, s.pinHash(studentID, pin)) {
		for _, c := range counters {
			if err := httpx.GiveBack(ctx, tx, c.scope, c.subject); err != nil {
				return v, nil, err
			}
		}
		_, err = tx.Exec(ctx, `update student_pins set wrong = 0, locked_until = null where student_id = $1`, studentID)
		return v, nil, err
	}
	wrong++
	pause := wrong%pinTries == 0
	_, err = tx.Exec(ctx, `update student_pins set wrong = $2, blocked = $3, locked_until = case when $4 then now() + $5::interval end where student_id = $1`, studentID, wrong, wrong >= pinBlock, pause, pinPause)
	switch {
	case wrong >= pinBlock:
		return v, errPINBlock, err
	case pause:
		return v, errPINPause(pinPause), err
	case pinTries-wrong%pinTries <= 2:
		return v, errPIN.WithCount(pinTries - wrong%pinTries), err
	}
	return v, errPIN, err
}
