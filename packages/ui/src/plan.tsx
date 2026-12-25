"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { longDate, rupiah } from "./format";
import { useAction } from "./hooks";
import { ErrorNotice } from "./states";

type Plan = Schemas["Plan"];

export const phaseLabel: Record<Plan["phase"], string> = { unpaid: "Belum aktif", active: "Aktif", grace: "Berakhir", ended: "Berakhir" };
const invoiceLabel = { pending: "Menunggu pembayaran", paid: "Lunas", cancelled: "Dibatalkan" };

function phaseText(plan: Plan, archive?: boolean) {
  if (plan.phase === "active") return `Paket aktif sampai ${longDate(plan.activeUntil!)}.`;
  if (plan.phase === "unpaid") return "Paket belum aktif.";
  if (plan.phase === "grace" && archive) return `Paket berakhir ${longDate(plan.activeUntil!)}. Cadangan dapat diunduh sampai ${longDate(plan.graceUntil!)}.`;
  return `Paket berakhir ${longDate(plan.activeUntil!)}. Data tetap tersimpan.`;
}

type PlanPanelProps = { plan: Plan; archive?: boolean; checkout: () => Promise<unknown>; onChange: () => void };

export function PlanPanel({ plan, archive, checkout, onChange }: PlanPanelProps) {
  const { run, busy, error } = useAction();
  const act = (action: () => Promise<unknown>) => run(action).then((ok) => ok && onChange());
  const pending = plan.invoices.find((invoice) => invoice.status === "pending");
  const pay = (id: string) => act(() => call(api.POST("/api/v1/invoices/{id}/simulated-payment", { params: { path: { id } } })));
  return (
    <>
      {plan.payments === "simulation" && (
        <p>
          <strong>Simulasi lokal</strong>
        </p>
      )}
      <p>{phaseText(plan, archive)}</p>
      {plan.payments === "closed" && <p>Pembelian paket belum tersedia.</p>}
      {plan.payments !== "closed" && !pending && (
        <div className="actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(checkout)}>
            {busy ? "Memproses…" : plan.phase === "unpaid" ? "Buat tagihan" : "Perpanjang paket"}
          </button>
        </div>
      )}
      {pending?.simulated && (
        <div className="actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => pay(pending.id)}>
            {busy ? "Mengaktifkan…" : "Aktifkan paket simulasi"}
          </button>
        </div>
      )}
      <ErrorNotice error={error} />
      {plan.invoices.length > 0 && (
        <section aria-labelledby="tagihan">
          <h2 id="tagihan">Tagihan</h2>
          <ul className="invoices">
            {plan.invoices.map((invoice) => (
              <li key={invoice.id}>
                <span>
                  {longDate(invoice.createdAt)}, {invoice.periodDays} hari
                </span>
                <span>{invoice.amount ? rupiah(invoice.amount) : "Nilai belum ditetapkan"}</span>
                <strong>{invoiceLabel[invoice.status]}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
