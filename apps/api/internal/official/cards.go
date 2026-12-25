package official

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"strings"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/httpx"
	"github.com/tacybanana/imajilearn/apps/api/internal/schools"
)

// passAlphabet leaves out characters that children confuse on paper.
const passAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

func newCard() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func newPass() string {
	b := make([]byte, 0, 8)
	for buf := make([]byte, 16); len(b) < 8; {
		_, _ = rand.Read(buf)
		for _, v := range buf {
			// Dropping the tail keeps every character equally likely.
			if int(v) < 256/len(passAlphabet)*len(passAlphabet) && len(b) < 8 {
				b = append(b, passAlphabet[int(v)%len(passAlphabet)])
			}
		}
	}
	return string(b)
}

// normalizeCode accepts what scanners and students produce. Printed cards carry a prefix that marks them as attendance cards.
func normalizeCode(code string) string {
	code = strings.ToLower(strings.NewReplacer(" ", "", "-", "").Replace(code))
	return strings.TrimPrefix(code, "ilk:")
}

type AttendanceCard struct {
	StudentID  string `json:"studentId" format:"uuid"`
	Name       string `json:"name"`
	RollNumber int    `json:"rollNumber"`
	Card       string `json:"card" doc:"Isi QR kartu untuk dipindai guru"`
	Pass       string `json:"pass" doc:"Kode pribadi yang diketik siswa pada QR sesi"`
}

type cardSheet struct {
	ClassName string           `json:"className"`
	Cards     []AttendanceCard `json:"cards"`
}

func (s *Service) registerCards() {
	type cardsInput struct {
		ClassPath
		Body struct {
			ReplaceStudentID string `json:"replaceStudentId,omitempty" doc:"Ganti kartu satu siswa. Kartu lamanya berhenti berlaku"`
		}
	}
	huma.Register(s.api, s.sch.Op("printAttendanceCards", http.MethodPost, "/school/classes/{id}/cards", "Siapkan kartu presensi untuk dicetak", schools.Admins),
		func(ctx context.Context, in *cardsInput) (*httpx.Out[cardSheet], error) {
			var sheet cardSheet
			err := s.sch.Change(ctx, schools.Admins, func(tx pgx.Tx, m schools.Member) error {
				c, err := findClass(ctx, tx, m, in.ID)
				if err != nil {
					return err
				}
				sheet.ClassName = c.Name
				replace := in.Body.ReplaceStudentID
				action := "class.cards_printed"
				if replace != "" {
					action = "class.card_replaced"
					tag, err := tx.Exec(ctx, `update official_students set card_code = null, pass_code = null where class_id = $1 and id::text = $2 and active`, c.ID, replace)
					if err != nil {
						return err
					}
					if tag.RowsAffected() == 0 {
						return errStudent
					}
				}
				rows, err := tx.Query(ctx, `select id, name, roll_number, coalesce(card_code, ''), coalesce(pass_code, '') from official_students
					where class_id = $1 and active and ($2 = '' or id::text = $2) order by roll_number`, c.ID, replace)
				if err != nil {
					return err
				}
				if sheet.Cards, err = pgx.CollectRows(rows, pgx.RowToStructByPos[AttendanceCard]); err != nil {
					return err
				}
				for i := range sheet.Cards {
					card := &sheet.Cards[i]
					if card.Card != "" && card.Pass != "" {
						continue
					}
					card.Card, card.Pass = newCard(), newPass()
					if _, err := tx.Exec(ctx, `update official_students set card_code = $2, pass_code = $3 where id = $1`, card.StudentID, card.Card, strings.ToLower(card.Pass)); err != nil {
						return err
					}
				}
				for i := range sheet.Cards {
					sheet.Cards[i].Pass = strings.ToUpper(sheet.Cards[i].Pass)
				}
				return schools.Log(ctx, tx, m, action, &c.ID)
			})
			if err != nil {
				return nil, err
			}
			return httpx.OK(sheet), nil
		})
}
