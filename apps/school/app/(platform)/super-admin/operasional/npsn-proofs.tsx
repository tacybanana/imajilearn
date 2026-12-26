"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { ErrorNotice, Ready, longDate, text, useAction, useLoad } from "@imajilearn/ui";
import { DownloadSimpleIcon } from "@phosphor-icons/react";

function Proof({ proof, onDecided }: { proof: Schemas["NPSNProof"]; onDecided: () => void }) {
  const { busy, error, run } = useAction();
  const decide = (approve: boolean, reason = "") =>
    void run(() =>
      call(api.POST("/api/v1/platform/npsn-proofs/{id}/decision", { params: { path: { id: proof.schoolId } }, body: { approve, reason, submittedAt: proof.submittedAt } })),
    ).then((ok) => ok && onDecided());
  return (
    <details>
      <summary>
        {proof.school} · NPSN {proof.npsn}
      </summary>
      <p className="console-muted">{[proof.district, `dikirim ${proof.sentBy}`, longDate(proof.submittedAt)].filter(Boolean).join(" · ")}</p>
      {proof.rival && <p role="note">NPSN ini sudah terverifikasi untuk {proof.rival}.</p>}
      <div className="row">
        <a className="console-btn" href={`/api/v1/platform/npsn-proofs/${proof.schoolId}/file`} download>
          <DownloadSimpleIcon size={17} aria-hidden /> Unduh bukti
        </a>
        <button type="button" className="console-btn" disabled={busy} onClick={() => decide(true)}>
          {busy ? "Memproses…" : "Setujui"}
        </button>
      </div>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          decide(false, text(new FormData(event.currentTarget), "reason"));
        }}
      >
        <label className="console-field">
          Alasan penolakan
          <input className="input" name="reason" maxLength={300} required />
        </label>
        <div className="row">
          <button className="console-btn" disabled={busy}>
            Tolak
          </button>
        </div>
      </form>
      <ErrorNotice error={error} />
    </details>
  );
}

export function NpsnProofs({ onChanged }: { onChanged: () => void }) {
  const state = useLoad("npsn-proofs", () => call(api.GET("/api/v1/platform/npsn-proofs")));
  return (
    <section className="card stack" aria-labelledby="npsn">
      <h2 id="npsn">Bukti NPSN</h2>
      <p className="console-muted">Cocokkan nama dan NPSN pada bukti dengan data sekolah Kemendikdasmen. Berkas dihapus setelah diputuskan.</p>
      <Ready state={state}>
        {({ items }) => (
          <>
            {items.length === 0 && <p>Tidak ada bukti yang menunggu.</p>}
            {items.map((proof) => (
              <Proof
                key={`${proof.schoolId} ${proof.submittedAt}`}
                proof={proof}
                onDecided={() => {
                  state.reload();
                  onChanged();
                }}
              />
            ))}
          </>
        )}
      </Ready>
    </section>
  );
}
