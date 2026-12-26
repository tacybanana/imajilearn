package schools

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/accounts"
	"github.com/tacybanana/imajilearn/apps/api/internal/billing"
	"github.com/tacybanana/imajilearn/apps/api/internal/db"
	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
	"github.com/tacybanana/imajilearn/apps/api/internal/secret"
)

const invitationLifetime = 7 * 24 * time.Hour

var (
	errInvitation = httpx.Fail(http.StatusNotFound, "INVITATION_NOT_FOUND", "Undangan tidak ditemukan.")
	errBadLink    = httpx.Fail(http.StatusNotFound, "INVITATION_INVALID", "Tautan undangan tidak dikenal. Periksa kembali tautannya atau minta yang baru.")
	errUsed       = httpx.Fail(http.StatusGone, "INVITATION_USED", "Undangan ini sudah dipakai.")
	errRevoked    = httpx.Fail(http.StatusGone, "INVITATION_REVOKED", "Undangan ini sudah dicabut sekolah.")
	errExpired    = httpx.Fail(http.StatusGone, "INVITATION_EXPIRED", "Undangan ini sudah lewat tujuh hari. Minta sekolah mengirim ulang.")
	errPending    = httpx.Fail(http.StatusConflict, "INVITATION_PENDING", "Email ini masih punya undangan aktif. Buat tautan baru dari daftar undangan.")
	errIsMember   = httpx.Fail(http.StatusConflict, "ALREADY_MEMBER", "Pemilik email ini sudah menjadi anggota.")
	errSeats      = httpx.Fail(http.StatusConflict, "SCHOOL_SEATS_FULL", "Kursi staf sudah penuh. Cabut undangan lama atau keluarkan anggota yang tidak aktif.")
	errNotReady   = httpx.Fail(http.StatusForbidden, "SCHOOL_PLAN_REQUIRED", "Paket sekolah ini belum aktif. Hubungi admin sekolah.")
)

type Invitation struct {
	ID        string    `json:"id" format:"uuid"`
	Email     string    `json:"email"`
	Role      string    `json:"role" enum:"ADMIN,OPERATOR,TEACHER"`
	Status    string    `json:"status" enum:"open,claimed,revoked,expired"`
	ExpiresAt time.Time `json:"expiresAt"`
	CreatedAt time.Time `json:"createdAt"`
}

const invitationSQL = `select i.id, i.email, i.role, case when i.claimed_at is not null then 'claimed' when i.revoked_at is not null then 'revoked'
	when i.expires_at <= now() then 'expired' else 'open' end, i.expires_at, i.created_at from invitations i `

func getInvitation(ctx context.Context, q db.Q, schoolID, id string) (Invitation, error) {
	rows, err := q.Query(ctx, invitationSQL+`where i.school_id = $1 and i.id = $2`, schoolID, id)
	if err != nil {
		return Invitation{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Invitation])
	if errors.Is(err, pgx.ErrNoRows) {
		return v, errInvitation
	}
	return v, err
}

type sentInvitation struct {
	Invitation Invitation `json:"invitation"`
	// The database only keeps a hash, so this response is the single time the link can be copied.
	Link    string `json:"link" doc:"Hanya tampil sekali"`
	Emailed bool   `json:"emailed"`
}

type invitationList struct {
	Items []Invitation `json:"items"`
}

// link opens the app the role works in. The token stays in the fragment, which browsers never send to a server.
func (s *Service) link(role, token string) string {
	origin := s.cfg.SchoolOrigin
	if role == Teacher {
		origin = s.cfg.GuruOrigin
	}
	return origin + "/gabung#undangan=" + token
}

func roleName(role string) string {
	return map[string]string{Admin: "admin", Operator: "operator", Teacher: "guru"}[role]
}

func (s *Service) deliver(ctx context.Context, m Member, inv Invitation, token string, email bool) (*httpx.Out[sentInvitation], error) {
	out := sentInvitation{Invitation: inv, Link: s.link(inv.Role, token)}
	if email && httpx.Limit(ctx, s.pool, "invite-mail", inv.Email, 5, 24*time.Hour) != nil {
		// One address gets a few mails a day at most. The link in the response still works.
		email = false
	}
	if email {
		var school string
		if err := s.pool.QueryRow(ctx, `select name from schools where id = $1`, m.SchoolID).Scan(&school); err != nil {
			return nil, err
		}
		err := s.mail.Send(ctx, mail.Compose(inv.Email, "invitation/"+inv.ID+"/"+secret.Fingerprint(token), "Undangan bergabung dengan "+school,
			[]string{m.Account.Name + " mengundangmu ke " + school + " sebagai " + roleName(inv.Role) + ".", "Masuk atau daftar dengan email ini, lalu baca kebijakan data sebelum bergabung. Tautan berlaku tujuh hari."},
			"Lihat undangan", out.Link))
		// The invitation already exists and its link is in the response, so a mail failure is reported instead of returned.
		if err != nil {
			slog.Error("invitation mail failed", "requestId", httpx.RequestID(ctx), "error", err)
		}
		out.Emailed = err == nil
	}
	return httpx.OK(out), nil
}

func (s *Service) registerInvitations() {
	huma.Register(s.api, s.Op("listInvitations", http.MethodGet, "/school/invitations", "Undangan staf", Staff),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[invitationList], error) {
			rows, err := s.pool.Query(ctx, invitationSQL+`where i.school_id = $1 order by i.created_at desc, i.id limit 200`, From(ctx).SchoolID)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Invitation])
			if err != nil {
				return nil, err
			}
			return httpx.OK(invitationList{Items: items}), nil
		})

	type inviteInput struct {
		Body struct {
			Email           string `json:"email" format:"email" maxLength:"254"`
			Role            string `json:"role" enum:"ADMIN,OPERATOR,TEACHER"`
			SendEmail       bool   `json:"sendEmail"`
			CurrentPassword string `json:"currentPassword,omitempty" maxLength:"128" doc:"Kata sandi pengirim. Wajib untuk peran ADMIN"`
		}
	}
	huma.Register(s.api, s.Op("createInvitation", http.MethodPost, "/school/invitations", "Undang staf lewat email atau tautan", Staff),
		func(ctx context.Context, in *inviteInput) (*httpx.Out[sentInvitation], error) {
			// An admin can take over the school, so an open session alone must not appoint one.
			if in.Body.Role == Admin && From(ctx).Role == Admin {
				if err := s.acc.ProvePassword(ctx, From(ctx).Account.ID, in.Body.CurrentPassword); err != nil {
					return nil, err
				}
			}
			email, token := strings.ToLower(strings.TrimSpace(in.Body.Email)), secret.New()
			// One member cannot use up what the whole school may send.
			if err := httpx.Limit(ctx, s.pool, "invite-by", From(ctx).ID, 100, 24*time.Hour); err != nil {
				return nil, err
			}
			if err := httpx.Limit(ctx, s.pool, "invite", From(ctx).SchoolID, 200, 24*time.Hour); err != nil {
				return nil, err
			}
			var inv Invitation
			var by Member
			err := s.Change(ctx, Staff, func(tx pgx.Tx, m Member) error {
				if m.Role == Operator && in.Body.Role != Teacher {
					return httpx.ErrForbidden
				}
				by = m
				var member bool
				if err := tx.QueryRow(ctx, `select exists (select 1 from memberships m join accounts a on a.id = m.account_id
					where m.school_id = $1 and m.ended_at is null and a.email = $2)`, m.SchoolID, email).Scan(&member); err != nil {
					return err
				}
				if member {
					return errIsMember
				}
				// An expired invitation no longer holds a seat, so a new one may replace it.
				if _, err := tx.Exec(ctx, `update invitations set revoked_at = now() where school_id = $1 and email = $2
					and claimed_at is null and revoked_at is null and expires_at <= now()`, m.SchoolID, email); err != nil {
					return err
				}
				var pending bool
				if err := tx.QueryRow(ctx, `select exists (select 1 from invitations where school_id = $1 and email = $2 and claimed_at is null and revoked_at is null)`,
					m.SchoolID, email).Scan(&pending); err != nil {
					return err
				}
				if pending {
					return errPending
				}
				if n, err := seats(ctx, tx, m.SchoolID); err != nil {
					return err
				} else if n.full() {
					return errSeats
				}
				var id string
				if err := tx.QueryRow(ctx, `insert into invitations (school_id, email, role, token_hash, created_by, expires_at)
					values ($1, $2, $3, $4, $5, now() + $6::interval) returning id`, m.SchoolID, email, in.Body.Role, secret.Hash(token), m.Account.ID, invitationLifetime).Scan(&id); err != nil {
					return err
				}
				if err := Log(ctx, tx, m, "invitation.created", &id); err != nil {
					return err
				}
				var err error
				inv, err = getInvitation(ctx, tx, m.SchoolID, id)
				return err
			})
			if err != nil {
				return nil, err
			}
			return s.deliver(ctx, by, inv, token, in.Body.SendEmail)
		})

	type renewInput struct {
		ID   string `path:"id" format:"uuid"`
		Body struct {
			SendEmail bool `json:"sendEmail"`
		}
	}
	huma.Register(s.api, s.Op("renewInvitation", http.MethodPost, "/school/invitations/{id}/renewal", "Ganti tautan undangan dan mulai lagi tujuh hari", Staff),
		func(ctx context.Context, in *renewInput) (*httpx.Out[sentInvitation], error) {
			// One member cannot use up what the whole school may send.
			if err := httpx.Limit(ctx, s.pool, "invite-by", From(ctx).ID, 100, 24*time.Hour); err != nil {
				return nil, err
			}
			if err := httpx.Limit(ctx, s.pool, "invite", From(ctx).SchoolID, 200, 24*time.Hour); err != nil {
				return nil, err
			}
			token := secret.New()
			var inv Invitation
			var by Member
			err := s.Change(ctx, Staff, func(tx pgx.Tx, m Member) (err error) {
				by = m
				if inv, err = manageable(ctx, tx, m, in.ID); err != nil {
					return err
				}
				switch inv.Status {
				case "claimed":
					return errUsed
				case "revoked":
					return errRevoked
				case "expired":
					n, err := seats(ctx, tx, m.SchoolID)
					if err != nil {
						return err
					}
					if n.full() {
						return errSeats
					}
				}
				if _, err := tx.Exec(ctx, `update invitations set token_hash = $2, expires_at = now() + $3::interval, created_by = $4 where id = $1`, inv.ID, secret.Hash(token), invitationLifetime, m.Account.ID); err != nil {
					return err
				}
				if err := Log(ctx, tx, m, "invitation.renewed", &inv.ID); err != nil {
					return err
				}
				inv, err = getInvitation(ctx, tx, m.SchoolID, inv.ID)
				return err
			})
			if err != nil {
				return nil, err
			}
			return s.deliver(ctx, by, inv, token, in.Body.SendEmail)
		})

	type idInput struct {
		ID string `path:"id" format:"uuid"`
	}
	huma.Register(s.api, s.Op("revokeInvitation", http.MethodDelete, "/school/invitations/{id}", "Cabut undangan", Staff),
		func(ctx context.Context, in *idInput) (*struct{}, error) {
			return nil, s.Change(ctx, Staff, func(tx pgx.Tx, m Member) error {
				inv, err := manageable(ctx, tx, m, in.ID)
				if err != nil || inv.Status == "revoked" {
					return err
				}
				if inv.Status == "claimed" {
					return errUsed
				}
				if _, err := tx.Exec(ctx, `update invitations set revoked_at = now() where id = $1`, inv.ID); err != nil {
					return err
				}
				return Log(ctx, tx, m, "invitation.revoked", &inv.ID)
			})
		})

	s.registerClaim()
}

// manageable hides staff invitations from operators, who may only invite teachers.
func manageable(ctx context.Context, tx pgx.Tx, m Member, id string) (Invitation, error) {
	inv, err := getInvitation(ctx, tx, m.SchoolID, id)
	if err == nil && m.Role == Operator && inv.Role != Teacher {
		return inv, httpx.ErrForbidden
	}
	return inv, err
}

type offer struct {
	Invitation
	schoolID, claimedBy, schoolName, phase string
}

func readOffer(ctx context.Context, q db.Q, token string) (offer, error) {
	var o offer
	err := q.QueryRow(ctx, `select i.id, i.school_id, coalesce(i.claimed_by::text, ''), i.email, i.role, i.expires_at, s.name, `+billing.PhaseSQL+`,
			case when i.claimed_at is not null then 'claimed' when i.revoked_at is not null then 'revoked' when i.expires_at <= now() then 'expired' else 'open' end
		from invitations i join schools s on s.id = i.school_id left join subscriptions sub on sub.school_id = s.id where i.token_hash = $1`, secret.Hash(token)).
		Scan(&o.ID, &o.schoolID, &o.claimedBy, &o.Email, &o.Role, &o.ExpiresAt, &o.schoolName, &o.phase, &o.Status)
	if errors.Is(err, pgx.ErrNoRows) {
		return o, errBadLink
	}
	return o, err
}

// check explains why an offer cannot be accepted. Holding the link does not reveal the school to another account.
func (o offer) check(a accounts.Account) error {
	if o.Email != a.Email {
		return httpx.Fail(http.StatusForbidden, "INVITATION_EMAIL_MISMATCH", "Undangan ini untuk "+maskEmail(o.Email)+". Kamu masuk sebagai "+a.Email+".")
	}
	switch o.Status {
	case "claimed":
		return errUsed
	case "revoked":
		return errRevoked
	case "expired":
		return errExpired
	}
	if o.phase != billing.Active {
		return errNotReady
	}
	return nil
}

func maskEmail(email string) string {
	name, domain, _ := strings.Cut(email, "@")
	first := []rune(name)
	return string(first[:min(1, len(first))]) + "***@" + domain
}

func (s *Service) registerClaim() {
	type previewInput struct {
		Body struct {
			Token string `json:"token" minLength:"20" maxLength:"100"`
		}
	}
	type preview struct {
		SchoolName     string    `json:"schoolName"`
		Role           string    `json:"role" enum:"ADMIN,OPERATOR,TEACHER"`
		Email          string    `json:"email"`
		ExpiresAt      time.Time `json:"expiresAt"`
		ConsentVersion string    `json:"consentVersion"`
	}
	limit := func(ctx context.Context) error {
		return httpx.Limit(ctx, s.pool, "claim", accounts.From(ctx).ID, 60, 15*time.Minute)
	}
	huma.Register(s.api, httpx.Op("previewInvitation", http.MethodPost, "/invitations/preview", "Lihat sekolah dan peran sebelum menerima undangan", s.acc.Require),
		func(ctx context.Context, in *previewInput) (*httpx.Out[preview], error) {
			if err := limit(ctx); err != nil {
				return nil, err
			}
			me := accounts.From(ctx)
			o, err := readOffer(ctx, s.pool, in.Body.Token)
			if err != nil {
				return nil, err
			}
			if err := o.check(me); err != nil {
				return nil, err
			}
			if _, err := findMember(ctx, s.pool, me); err == nil {
				return nil, errAlreadyMember
			} else if !errors.Is(err, errNoSchool) {
				return nil, err
			}
			return httpx.OK(preview{SchoolName: o.schoolName, Role: o.Role, Email: o.Email, ExpiresAt: o.ExpiresAt, ConsentVersion: ConsentVersion}), nil
		})

	type claimInput struct {
		Body struct {
			Token          string `json:"token" minLength:"20" maxLength:"100"`
			ConsentVersion string `json:"consentVersion"`
		}
	}
	huma.Register(s.api, httpx.Op("claimInvitation", http.MethodPost, "/invitations/claim", "Setujui kebijakan data dan bergabung", s.acc.Require),
		func(ctx context.Context, in *claimInput) (out *httpx.Out[School], err error) {
			if err := limit(ctx); err != nil {
				return nil, err
			}
			if in.Body.ConsentVersion != ConsentVersion {
				return nil, errStaleConsent
			}
			me := accounts.From(ctx)
			var admin string
			err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
				o, err := readOffer(ctx, tx, in.Body.Token)
				if err != nil {
					return err
				}
				if err := lockSchool(ctx, tx, o.schoolID); err != nil {
					return err
				}
				// Read again: another claim or a revocation may have finished while this one waited for the lock.
				if o, err = readOffer(ctx, tx, in.Body.Token); err != nil {
					return err
				}
				m, memberErr := findMember(ctx, tx, me)
				if memberErr != nil && !errors.Is(memberErr, errNoSchool) {
					return memberErr
				}
				joined := memberErr == nil
				if joined && o.claimedBy == me.ID && m.SchoolID == o.schoolID {
					out, err = s.read(ctx, tx, m) // The same person retried after a lost response.
					return err
				}
				if err := o.check(me); err != nil {
					return err
				}
				if joined {
					return errAlreadyMember
				}
				if n, err := seats(ctx, tx, o.schoolID); err != nil {
					return err
				} else if n.Used >= n.Limit {
					return errSeats
				}
				if _, err := s.join(ctx, tx, o.schoolID, me.ID, o.Role); err != nil {
					return err
				}
				if _, err := tx.Exec(ctx, `update invitations set claimed_by = $2, claimed_at = now() where id = $1`, o.ID, me.ID); err != nil {
					return err
				}
				if m, err = findMember(ctx, tx, me); err != nil {
					return err
				}
				if err := Log(ctx, tx, m, "member.joined", &m.ID); err != nil {
					return err
				}
				if m.Role == Admin {
					admin = m.ID
				}
				out, err = s.read(ctx, tx, m)
				return err
			})
			if err == nil && admin != "" {
				s.tellAdmins(ctx, admin)
			}
			return out, uniqueError(err)
		})
}
