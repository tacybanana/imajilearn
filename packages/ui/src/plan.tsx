"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { ReceiptIcon } from "@phosphor-icons/react";
import { useAction } from "./hooks";
import { longDate, rupiah } from "./format";
import { Notice } from "./states";

type Plan = Schemas["Plan"];

export const phaseLabel: Record<Plan["phase"], string> = { unpaid: "Belum aktif", active: "Aktif", grace: "Berakhir", ended: "Berakhir" };
const phaseTone: Record<Plan["phase"], string> = { unpaid: "", active: "badge-success", grace: "badge-warning", ended: "badge-danger" };

export function PhaseBadge({ phase }: { phase: Plan["phase"] }) {
  return <span className={`badge ${phaseTone[phase]}`}>{phaseLabel[phase]}</span>;
}

function phaseText(plan: Plan, archive?: boolean) {
  if (plan.phase === "active") return `Aktif sampai ${longDate(plan.activeUntil!)}.`;
  if (plan.phase === "grace" && archive) return `Berakhir ${longDate(plan.activeUntil!)}. Arsip dapat diunduh sampai ${longDate(plan.graceUntil!)}.`;
  if (plan.phase === "unpaid") return "Paket aktif setelah pembayaran terverifikasi.";
  return `Berakhir ${longDate(plan.activeUntil!)}. Data tetap tersimpan.`;
}

type PlanPanelProps = { title: string; plan: Plan; archive?: boolean; checkout: () => Promise<unknown>; onChange: () => void };

export function PlanPanel({ title, plan, archive, checkout, onChange }: PlanPanelProps) {
  const { run, busy, error } = useAction();
  const pending = plan.invoices.some((invoice) => invoice.status === "pending");
  const act = (action: () => Promise<unknown>) => run(action).then((ok) => ok && onChange());
  return (
    <>
      <section className="card">
        <div className="row-between">
          <h2>{title}</h2>
          <span className="row">
            {plan.payments === "simulation" && <span className="badge">Simulasi</span>}
            <PhaseBadge phase={plan.phase} />
          </span>
        </div>
        <p>{phaseText(plan, archive)}</p>
        {plan.payments === "closed" ? (
          <Notice>Pembayaran belum dibuka.</Notice>
        ) : (
          !pending && (
            <div className="actions">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(checkout)}>
                <ReceiptIcon size={20} aria-hidden /> {plan.phase === "unpaid" ? "Buat tagihan" : "Perpanjang paket"}
              </button>
            </div>
          )
        )}
        {error && <Notice tone="danger">{error.message}</Notice>}
      </section>
      {plan.invoices.length > 0 && (
        <section aria-labelledby="tagihan" className="section">
          <h2 id="tagihan">Tagihan</h2>
          <div className="table-frame">
            <table className="table table-cards">
              <thead>
                <tr>
                  <th scope="col">Dibuat</th>
                  <th scope="col">Masa</th>
                  <th scope="col">Nilai</th>
                  <th scope="col">Status</th>
                  <td />
                </tr>
              </thead>
              <tbody>
                {plan.invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <th scope="row">{longDate(invoice.createdAt)}</th>
                    <td data-label="Masa">{invoice.periodDays} hari</td>
                    <td data-label="Nilai">{invoice.amount ? rupiah(invoice.amount) : "Belum ditetapkan"}</td>
                    <td data-label="Status">
                      <span className={`badge ${invoice.status === "paid" ? "badge-success" : invoice.status === "pending" ? "badge-warning" : ""}`}>
                        {invoice.status === "paid" ? "Lunas" : invoice.status === "pending" ? "Menunggu pembayaran" : "Dibatalkan"}
                      </span>
                    </td>
                    <td>
                      {invoice.status === "pending" && invoice.simulated && (
                        <span className="actions">
                          <button type="button" className="btn btn-small" disabled={busy} onClick={() => act(() => call(api.POST("/api/v1/invoices/{id}/simulated-payment", { params: { path: { id: invoice.id } } })))}>
                            Bayar simulasi
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
