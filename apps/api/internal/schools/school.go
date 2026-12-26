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

var (
	errAlreadyMember = httpx.Fail(http.StatusConflict, "SCHOOL_MEMBERSHIP_EXISTS", "Akun ini sudah bergabung dengan sekolah. Keluar dari sekolah itu lebih dulu.")
	errLastAdmin     = httpx.Fail(http.StatusConflict, "LAST_ADMIN", "Sekolah harus punya minimal satu admin. Angkat admin lain lebih dulu.")
	errMember        = httpx.Fail(http.StatusNotFound, "MEMBER_NOT_FOUND", "Anggota tidak ditemukan.")
	errStaleConsent  = httpx.FailField("consentVersion", "Kebijakan data sudah diperbarui. Muat ulang halaman.")
)

// SchoolProfile is exported because Huma skips embedded structs with unexported names.
type SchoolProfile struct {
	Name         string `json:"name" minLength:"1" maxLength:"100"`
	NPSN         string `json:"npsn,omitempty" pattern:"^([0-9]{8})?$" patternDescription:"8 angka"`
	District     string `json:"district,omitempty" maxLength:"100"`
	Timezone     string `json:"timezone" enum:"Asia/Jakarta,Asia/Makassar,Asia/Jayapura"`
	AcademicYear int    `json:"academicYear" minimum:"2000" maximum:"2100" doc:"Tahun awal tahun ajaran"`
	Semester     int    `json:"semester" enum:"1,2"`
}

type School struct {
	SchoolProfile
	ID                   string        `json:"id" format:"uuid"`
	NPSNStatus           string        `json:"npsnStatus" enum:"missing,unverified,pending,rejected,verified"`
	NPSNReason           string        `json:"npsnReason" doc:"Alasan bukti terakhir ditolak. Hanya untuk admin"`
	OperatorSeesTeachers bool          `json:"operatorSeesTeachers"`
	Version              int           `json:"version"`
	MembershipID         string        `json:"membershipId" format:"uuid"`
	Role                 string        `json:"role" enum:"ADMIN,OPERATOR,TEACHER"`
	ConsentRequired      bool          `json:"consentRequired"`
	ConsentVersion       string        `json:"consentVersion" doc:"Versi kebijakan yang berlaku"`
	Plan                 SchoolPlanned `json:"plan"`
	Seats                Seats         `json:"seats"`
	GuruURL              string        `json:"guruUrl"`
}

type SchoolPlanned struct {
	Phase       string     `json:"phase" enum:"unpaid,active,grace,ended"`
	ActiveUntil *time.Time `json:"activeUntil,omitempty"`
}

func (p *SchoolProfile) clean() error {
	p.Name = strings.Join(strings.Fields(p.Name), " ")
	p.District = strings.Join(strings.Fields(p.District), " ")
	if p.Name == "" {
		return httpx.FailField("name", "Isi nama sekolah.")
	}
	return nil
}

func (s *Service) read(ctx context.Context, q db.Q, m Member) (*httpx.Out[School], error) {
	v := School{MembershipID: m.ID, Role: m.Role, ConsentRequired: m.consent != ConsentVersion, ConsentVersion: ConsentVersion, GuruURL: s.cfg.GuruOrigin}
	err := q.QueryRow(ctx, `select s.id, s.name, coalesce(s.npsn, ''), s.district, s.timezone, s.academic_year, s.semester, s.operator_sees_teachers, s.version,
			sub.active_until, `+billing.PhaseSQL+`, `+npsnSQL+`
		from schools s left join subscriptions sub on sub.school_id = s.id where s.id = $1`, m.SchoolID).
		Scan(&v.ID, &v.Name, &v.NPSN, &v.District, &v.Timezone, &v.AcademicYear, &v.Semester, &v.OperatorSeesTeachers, &v.Version, &v.Plan.ActiveUntil, &v.Plan.Phase, &v.NPSNStatus, &v.NPSNReason)
	if err != nil {
		return nil, err
	}
	if m.Role != Admin {
		v.NPSNReason = ""
	}
	if v.Seats, err = seats(ctx, q, m.SchoolID); err != nil {
		return nil, err
	}
	return httpx.OK(v), nil
}

func uniqueError(err error) error {
	switch {
	case db.IsUnique(err, "memberships_one_live_school"):
		return errAlreadyMember
	}
	return err
}

func (s *Service) join(ctx context.Context, tx pgx.Tx, schoolID, accountID, role string) (id string, err error) {
	err = tx.QueryRow(ctx, `insert into memberships (school_id, account_id, role, consent_version) values ($1, $2, $3, $4) returning id`,
		schoolID, accountID, role, ConsentVersion).Scan(&id)
	return id, err
}

func (s *Service) Register() {
	s.registerSchool()
	s.registerMembers()
	s.registerInvitations()
	s.registerNPSN()
}

func (s *Service) registerSchool() {
	type createInput struct {
		Body struct {
			SchoolProfile
			ConsentVersion string `json:"consentVersion"`
		}
	}
	huma.Register(s.api, httpx.Op("createSchool", http.MethodPost, "/schools", "Daftarkan sekolah dan jadi admin pertama", s.acc.Require),
		func(ctx context.Context, in *createInput) (out *httpx.Out[School], err error) {
			if err := in.Body.clean(); err != nil {
				return nil, err
			}
			if in.Body.ConsentVersion != ConsentVersion {
				return nil, errStaleConsent
			}
			me := accounts.From(ctx)
			err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
				var id string
				p := in.Body.SchoolProfile
				if err := npsnFree(ctx, tx, p.NPSN, ""); err != nil {
					return err
				}
				if err := tx.QueryRow(ctx, `insert into schools (name, npsn, district, timezone, academic_year, semester)
					values ($1, nullif($2, ''), $3, $4, $5, $6) returning id`, p.Name, p.NPSN, p.District, p.Timezone, p.AcademicYear, p.Semester).Scan(&id); err != nil {
					return err
				}
				if _, err := s.join(ctx, tx, id, me.ID, Admin); err != nil {
					return err
				}
				m, err := findMember(ctx, tx, me)
				if err != nil {
					return err
				}
				if err := Log(ctx, tx, m, "school.created", nil); err != nil {
					return err
				}
				out, err = s.read(ctx, tx, m)
				return err
			})
			return out, uniqueError(err)
		})

	anyone := Rule{AnyPhase: true, NoConsent: true}
	huma.Register(s.api, s.Op("getSchool", http.MethodGet, "/school", "Sekolah tempat akun ini bergabung", anyone),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[School], error) {
			return s.read(ctx, s.pool, From(ctx))
		})

	type updateInput struct {
		Body struct {
			SchoolProfile
			OperatorSeesTeachers bool `json:"operatorSeesTeachers"`
			Version              int  `json:"version"`
		}
	}
	huma.Register(s.api, s.Op("updateSchool", http.MethodPut, "/school", "Ubah profil sekolah", AdminsPaid),
		func(ctx context.Context, in *updateInput) (out *httpx.Out[School], err error) {
			if err := in.Body.clean(); err != nil {
				return nil, err
			}
			err = s.Change(ctx, AdminsPaid, func(tx pgx.Tx, m Member) error {
				b := in.Body
				var name, npsn string
				if err := tx.QueryRow(ctx, `select name, coalesce(npsn, '') from schools where id = $1`, m.SchoolID).Scan(&name, &npsn); err != nil {
					return err
				}
				if npsn != b.NPSN {
					if err := npsnFree(ctx, tx, b.NPSN, m.SchoolID); err != nil {
						return err
					}
				}
				if npsn != b.NPSN || name != b.Name {
					// Somebody compared this name with this number, so neither may change under a proof.
					if _, err := tx.Exec(ctx, `delete from npsn_proofs where school_id = $1`, m.SchoolID); err != nil {
						return err
					}
				}
				tag, err := tx.Exec(ctx, `update schools set name = $3, npsn = nullif($4, ''), npsn_verified_at = case when npsn = $4 and name = $3 then npsn_verified_at end, district = $5, timezone = $6, academic_year = $7, semester = $8,
					operator_sees_teachers = $9, version = version + 1 where id = $1 and version = $2`,
					m.SchoolID, b.Version, b.Name, b.NPSN, b.District, b.Timezone, b.AcademicYear, b.Semester, b.OperatorSeesTeachers)
				if err != nil {
					return err
				}
				if tag.RowsAffected() == 0 {
					return httpx.ErrVersion
				}
				if err := Log(ctx, tx, m, "school.updated", nil); err != nil {
					return err
				}
				out, err = s.read(ctx, tx, m)
				return err
			})
			return out, uniqueError(err)
		})

	type consentInput struct {
		Body struct {
			ConsentVersion string `json:"consentVersion"`
		}
	}
	huma.Register(s.api, s.Op("consentToSchool", http.MethodPost, "/school/consent", "Setujui kebijakan data sekolah yang berlaku", anyone),
		func(ctx context.Context, in *consentInput) (out *httpx.Out[School], err error) {
			if in.Body.ConsentVersion != ConsentVersion {
				return nil, errStaleConsent
			}
			err = s.Change(ctx, anyone, func(tx pgx.Tx, m Member) error {
				if _, err := tx.Exec(ctx, `update memberships set consent_version = $2, consented_at = now() where id = $1`, m.ID, ConsentVersion); err != nil {
					return err
				}
				m.consent = ConsentVersion
				if err := Log(ctx, tx, m, "member.consented", &m.ID); err != nil {
					return err
				}
				out, err = s.read(ctx, tx, m)
				return err
			})
			return out, err
		})

	huma.Register(s.api, s.Op("getSchoolPlan", http.MethodGet, "/school/plan", "Paket dan tagihan sekolah", AdminsPaid),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[billing.Plan], error) {
			id := From(ctx).SchoolID
			p, err := s.bill.Plan(ctx, nil, &id)
			if err != nil {
				return nil, err
			}
			return httpx.OK(p), nil
		})

	huma.Register(s.api, s.Op("checkoutSchoolPlan", http.MethodPost, "/school/plan/invoices", "Buat tagihan paket sekolah", AdminsPaid),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[billing.Invoice], error) {
			m := From(ctx)
			inv, err := s.bill.Checkout(ctx, m.Account.ID, nil, &m.SchoolID)
			if err != nil {
				return nil, err
			}
			return httpx.OK(inv), nil
		})
}

type MemberView struct {
	ID       string    `json:"id" format:"uuid"`
	Name     string    `json:"name"`
	Email    string    `json:"email"`
	Role     string    `json:"role" enum:"ADMIN,OPERATOR,TEACHER"`
	JoinedAt time.Time `json:"joinedAt"`
	Version  int       `json:"version"`
}

const memberSQL = `select m.id, a.name, a.email, m.role, m.joined_at, m.version from memberships m join accounts a on a.id = m.account_id `

type memberList struct {
	Items []MemberView `json:"items"`
}

func (s *Service) registerMembers() {
	huma.Register(s.api, s.Op("listMembers", http.MethodGet, "/school/members", "Staf aktif sekolah", Staff),
		func(ctx context.Context, _ *struct{}) (*httpx.Out[memberList], error) {
			rows, err := s.pool.Query(ctx, memberSQL+`where m.school_id = $1 and m.ended_at is null order by lower(a.name), m.id`, From(ctx).SchoolID)
			if err != nil {
				return nil, err
			}
			items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[MemberView])
			if err != nil {
				return nil, err
			}
			return httpx.OK(memberList{Items: items}), nil
		})

	type roleInput struct {
		ID   string `path:"id" format:"uuid"`
		Body struct {
			Role            string `json:"role" enum:"ADMIN,OPERATOR,TEACHER"`
			Version         int    `json:"version"`
			CurrentPassword string `json:"currentPassword,omitempty" maxLength:"128" doc:"Kata sandi pengirim. Wajib untuk peran ADMIN"`
		}
	}
	huma.Register(s.api, s.Op("updateMember", http.MethodPatch, "/school/members/{id}", "Ubah peran anggota", Admins),
		func(ctx context.Context, in *roleInput) (*httpx.Out[MemberView], error) {
			// An admin can take over the school, so an open session alone must not appoint one.
			if in.Body.Role == Admin && From(ctx).Role == Admin {
				if err := s.acc.ProvePassword(ctx, From(ctx).Account.ID, in.Body.CurrentPassword); err != nil {
					return nil, err
				}
			}
			var v MemberView
			var appointed bool
			err := s.Change(ctx, Admins, func(tx pgx.Tx, m Member) error {
				target, err := liveMember(ctx, tx, m.SchoolID, in.ID)
				if err != nil {
					return err
				}
				appointed = in.Body.Role == Admin && target.Role != Admin
				if target.Version != in.Body.Version {
					return httpx.ErrVersion
				}
				if in.Body.Role != Admin {
					if err := keepAdmin(ctx, tx, m.SchoolID, target); err != nil {
						return err
					}
				}
				if _, err := tx.Exec(ctx, `update memberships set role = $2, version = version + 1 where id = $1`, target.ID, in.Body.Role); err != nil {
					return err
				}
				if err := revokeBeyond(ctx, tx, target.ID, in.Body.Role); err != nil {
					return err
				}
				if err := Log(ctx, tx, m, "member.role_changed", &target.ID); err != nil {
					return err
				}
				v, err = liveMember(ctx, tx, m.SchoolID, in.ID)
				return err
			})
			if err != nil {
				return nil, err
			}
			if appointed {
				s.tellAdmins(ctx, v.ID)
			}
			return httpx.OK(v), nil
		})

	type idInput struct {
		ID string `path:"id" format:"uuid"`
	}
	huma.Register(s.api, s.Op("removeMember", http.MethodDelete, "/school/members/{id}", "Keluarkan anggota", Staff),
		func(ctx context.Context, in *idInput) (*struct{}, error) {
			return nil, s.Change(ctx, Staff, func(tx pgx.Tx, m Member) error {
				target, err := liveMember(ctx, tx, m.SchoolID, in.ID)
				if err != nil {
					return err
				}
				if m.Role == Operator && target.Role != Teacher {
					return httpx.ErrForbidden
				}
				return end(ctx, tx, m, target, "member.removed")
			})
		})

	leave := Rule{AnyPhase: true, NoConsent: true}
	huma.Register(s.api, s.Op("leaveSchool", http.MethodDelete, "/school/membership", "Keluar dari sekolah", leave),
		func(ctx context.Context, _ *struct{}) (*struct{}, error) {
			return nil, s.Change(ctx, leave, func(tx pgx.Tx, m Member) error {
				return end(ctx, tx, m, MemberView{ID: m.ID, Role: m.Role}, "member.left")
			})
		})
}

func liveMember(ctx context.Context, tx pgx.Tx, schoolID, id string) (MemberView, error) {
	rows, err := tx.Query(ctx, memberSQL+`where m.school_id = $1 and m.id = $2 and m.ended_at is null`, schoolID, id)
	if err != nil {
		return MemberView{}, err
	}
	v, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[MemberView])
	if errors.Is(err, pgx.ErrNoRows) {
		return v, errMember
	}
	return v, err
}

func keepAdmin(ctx context.Context, tx pgx.Tx, schoolID string, target MemberView) error {
	if target.Role != Admin {
		return nil
	}
	var others bool
	err := tx.QueryRow(ctx, `select exists (select 1 from memberships where school_id = $1 and role = 'ADMIN' and ended_at is null and id <> $2)`, schoolID, target.ID).Scan(&others)
	if err == nil && !others {
		return errLastAdmin
	}
	return err
}

// tellAdmins mails every admin about a new one, who included. An open session is enough to appoint an admin, so it must not go unnoticed.
func (s *Service) tellAdmins(ctx context.Context, membershipID string) {
	type letter struct{ Email, School, Name string }
	rows, err := s.pool.Query(ctx, `select a.email, s.name, n.name from memberships new join accounts n on n.id = new.account_id join schools s on s.id = new.school_id
		join memberships m on m.school_id = s.id and m.role = 'ADMIN' and m.ended_at is null join accounts a on a.id = m.account_id where new.id = $1`, membershipID)
	var letters []letter
	if err == nil {
		letters, err = pgx.CollectRows(rows, pgx.RowToStructByPos[letter])
	}
	for _, l := range letters {
		err = errors.Join(err, s.mail.Send(ctx, mail.Compose(l.Email, "admin/"+membershipID+"/"+secret.Fingerprint(l.Email+time.Now().Format(time.DateOnly)), "Admin baru di "+l.School,
			[]string{l.Name + " sekarang admin " + l.School + " dan dapat mengelola anggota serta data sekolah.", "Bila ini tidak seharusnya terjadi, ubah perannya dan ganti kata sandimu."},
			"Lihat anggota", s.cfg.SchoolOrigin+"/anggota")))
	}
	// The change is already saved, so a mail failure must not turn it into an error.
	if err != nil {
		slog.Error("admin notice failed", "requestId", httpx.RequestID(ctx), "error", err)
	}
}

// revokeBeyond withdraws the open invitations a member may no longer give out. Otherwise they could come back through one of their own.
func revokeBeyond(ctx context.Context, tx pgx.Tx, membershipID, role string) error {
	_, err := tx.Exec(ctx, `
		update invitations i set revoked_at = now() from memberships m
		where m.id = $1 and i.school_id = m.school_id and i.created_by = m.account_id and i.claimed_at is null and i.revoked_at is null
			and $2 <> 'ADMIN' and not ($2 = 'OPERATOR' and i.role = 'TEACHER')`, membershipID, role)
	return err
}

func end(ctx context.Context, tx pgx.Tx, m Member, target MemberView, action string) error {
	if err := keepAdmin(ctx, tx, m.SchoolID, target); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `update memberships set ended_at = now(), version = version + 1 where id = $1`, target.ID); err != nil {
		return err
	}
	if err := revokeBeyond(ctx, tx, target.ID, ""); err != nil {
		return err
	}
	// Reflections were opened for this school only, so the next one does not see them.
	if _, err := tx.Exec(ctx, `update teaching_logs l set share_reflection = false from memberships m where m.id = $1 and l.account_id = m.account_id and l.share_reflection`, target.ID); err != nil {
		return err
	}
	// What a teacher handed in goes with them. Notes, reports and official classes stay with the school.
	if _, err := tx.Exec(ctx, `update submissions x set withdrawn_at = now() from frozen_copies f where f.id = x.id and f.owner_id = $1 and x.withdrawn_at is null`, target.ID); err != nil {
		return err
	}
	return Log(ctx, tx, m, action, &target.ID)
}
