package billing

import (
	"context"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/tacybanana/imajilearn/apps/api/internal/mail"
)

// Notices counts what one run did.
type Notices struct {
	Sent    int
	Failed  int
	Skipped int // Sent before, or renewed in the meantime.
}

var months = []string{"Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"}

func moment(t time.Time) string {
	t = t.In(time.FixedZone("WIB", 7*3600))
	return fmt.Sprintf("%d %s %d pukul %s WIB", t.Day(), months[t.Month()-1], t.Year(), t.Format("15.04"))
}

func rupiah(amount int64) string {
	digits := fmt.Sprint(amount)
	var out strings.Builder
	for i, d := range digits {
		if i > 0 && (len(digits)-i)%3 == 0 {
			out.WriteByte('.')
		}
		out.WriteRune(d)
	}
	return "Rp" + out.String()
}

type reminder struct {
	Subscription string
	ActiveUntil  time.Time
	School       bool
	Stage        string
	Reader       string
	Email        string
}

func (r reminder) message(guru, school string) mail.Message {
	name, origin, kept := "Paket Guru", guru, "Materi dan data kelas pribadi tetap tersimpan."
	if r.School {
		name, origin = "Paket Sekolah", school
		kept = "Admin sekolah dapat mengunduh kelas resmi dan laporan terkunci sampai " + moment(r.ActiveUntil.AddDate(0, 0, 7)) + "."
	}
	var subject string
	var text []string
	switch r.Stage {
	case "upcoming":
		subject = name + " akan berakhir"
		text = []string{"Masa aktif berakhir pada " + moment(r.ActiveUntil) + ". Perpanjang paket agar fitur berbayar tetap tersedia."}
	case "due":
		subject = "Perpanjang " + name
		text = []string{"Masa aktif berakhir pada " + moment(r.ActiveUntil) + ". Pembuatan dengan AI sudah berhenti.", kept}
	default:
		subject = name + " telah berakhir"
		text = []string{"Masa unduh sudah berakhir. Data tidak dihapus. Aktifkan kembali paket untuk membukanya."}
	}
	key := fmt.Sprintf("billing/%s/%d/%s/%s", r.Subscription, r.ActiveUntil.UnixMicro(), r.Stage, r.Reader)
	return mail.Compose(r.Email, key, subject, text, "Buka langganan", origin+"/langganan")
}

// SendNotices sends the reminders and receipts that are due. Running it again sends nothing twice.
// Plans that were only ever paid in simulation are left out unless simulated is true.
func SendNotices(ctx context.Context, q interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
	QueryRow(context.Context, string, ...any) pgx.Row
}, sender mail.Sender, guru, school string, simulated bool) (n Notices, err error) {
	// The conditions are checked once more at the moment of sending, because a renewal may arrive during the run.
	const claim = `insert into billing_mails (key) select $1 where $2::uuid is null or exists (select 1 from subscriptions where id = $2 and active_until = $3)
		on conflict (key) do update set tried_at = now() where billing_mails.sent_at is null and billing_mails.tried_at < now() - interval '10 minutes'
			and billing_mails.created_at > now() - interval '23 hours' returning key`
	deliver := func(m mail.Message, subscription *string, until *time.Time) error {
		var key string
		err := q.QueryRow(ctx, claim, m.Key, subscription, until).Scan(&key)
		if err == pgx.ErrNoRows {
			n.Skipped++
			return nil
		}
		if err != nil {
			return err
		}
		if err := sender.Send(ctx, m); err != nil {
			// Resend forgets a key after a day, so a message that failed for that long is left for a person to look at.
			slog.ErrorContext(ctx, "billing mail not sent", "key", m.Key, "error", err)
			n.Failed++
			return nil
		}
		n.Sent++
		return q.QueryRow(ctx, `update billing_mails set sent_at = now() where key = $1 returning key`, m.Key).Scan(&key)
	}

	rows, err := q.Query(ctx, `select sub.id, sub.active_until, sub.school_id is not null,
			case when sub.active_until > now() then 'upcoming' when sub.active_until + interval '7 days' > now() then 'due' else 'ended' end, a.id, a.email
		from subscriptions sub join accounts a on a.id = sub.account_id
			or a.id in (select m.account_id from memberships m where m.school_id = sub.school_id and m.role = 'ADMIN' and m.ended_at is null)
		where sub.active_until > now() - interval '14 days' and sub.active_until <= now() + interval '7 days'
			and exists (select 1 from invoices i where i.subscription_id = sub.id and i.status = 'paid' and (not i.simulated or $1))
		order by sub.active_until, a.id`, simulated)
	if err != nil {
		return n, err
	}
	reminders, err := pgx.CollectRows(rows, pgx.RowToStructByPos[reminder])
	if err != nil {
		return n, err
	}
	for _, r := range reminders {
		if err := deliver(r.message(guru, school), &r.Subscription, &r.ActiveUntil); err != nil {
			return n, err
		}
	}

	type receipt struct {
		ID, Reference, Email string
		Amount               int64
		PaidAt               time.Time
		School               bool
	}
	rows, err = q.Query(ctx, `select i.id, coalesce(i.provider_ref, ''), a.email, i.amount, i.paid_at, sub.school_id is not null
		from invoices i join accounts a on a.id = i.created_by join subscriptions sub on sub.id = i.subscription_id
		where i.status = 'paid' and not i.simulated and i.paid_at > now() - interval '14 days' order by i.paid_at`)
	if err != nil {
		return n, err
	}
	receipts, err := pgx.CollectRows(rows, pgx.RowToStructByPos[receipt])
	if err != nil {
		return n, err
	}
	for _, r := range receipts {
		origin := guru
		if r.School {
			origin = school
		}
		text := []string{"Pembayaran " + rupiah(r.Amount) + " diterima pada " + moment(r.PaidAt) + ".", "Nomor bukti: " + r.ID + ". Referensi pembayaran: " + r.Reference + "."}
		if err := deliver(mail.Compose(r.Email, "billing/invoice/"+r.ID, "Bukti pembayaran ImajiLearn", text, "Buka langganan", origin+"/langganan"), nil, nil); err != nil {
			return n, err
		}
	}
	return n, nil
}
