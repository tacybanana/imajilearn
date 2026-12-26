"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Confirm, Form, PasswordField, Ready, SelectField, TextField, mediumDate, text, useAction, useLoad, ErrorNotice } from "@imajilearn/ui";
import { roleLabel, type Role } from "@imajilearn/ui/school";
import { CheckIcon, CopyIcon, EnvelopeSimpleOpenIcon, PaperPlaneTiltIcon, ProhibitIcon, TicketIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useSchool } from "../school-frame";

type Invitation = Schemas["Invitation"];
type Sent = Schemas["SentInvitation"];

const statusLabel: Record<Invitation["status"], [string, string]> = {
  open: ["Aktif", "badge badge-success"],
  claimed: ["Diterima", "badge"],
  revoked: ["Dicabut", "badge"],
  expired: ["Kedaluwarsa", "badge"],
};

function SentLink({ sent, onClose }: { sent: Sent; onClose: () => void }) {
  const [copied, setCopied] = useState<"ok" | "failed">();
  const copy = () =>
    navigator.clipboard.writeText(sent.link).then(
      () => setCopied("ok"),
      () => setCopied("failed"),
    );
  return (
    <section className="card stack">
      <h2 className="heading">
        <TicketIcon size={18} aria-hidden /> Tautan untuk {sent.invitation.email}
      </h2>
      <code className="secret">{sent.link}</code>
      <p className="muted" role="status">
        {sent.emailed ? "Email dikirim. Tautan ini juga bisa disalin." : "Salin sekarang. Undangan hanya ditampilkan sekali."}
      </p>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => void copy()}>
          {copied === "ok" ? <CheckIcon size={18} aria-hidden /> : <CopyIcon size={18} aria-hidden />} {copied === "ok" ? "Tersalin" : "Salin tautan"}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Selesai
        </button>
        {copied === "failed" && (
          <p className="field-error" role="alert">
            Penyalinan ditolak browser. Pilih teks di atas, lalu salin manual.
          </p>
        )}
      </div>
    </section>
  );
}

function InviteForm({ admin, onSent }: { admin: boolean; onSent: (sent: Sent) => void }) {
  const [role, setRole] = useState<Role>("TEACHER");
  return (
    <Form
      className="card form"
      onSubmit={async (data) => {
        const body = {
          email: text(data, "email"),
          role: (text(data, "role") || "TEACHER") as Role,
          sendEmail: data.has("sendEmail"),
          currentPassword: String(data.get("currentPassword") ?? ""),
        };
        onSent(await call(api.POST("/api/v1/school/invitations", { body })));
      }}
    >
      {({ busy, field }) => (
        <>
          <h2 className="heading">
            <EnvelopeSimpleOpenIcon size={18} aria-hidden /> Undangan baru
          </h2>
          <div className="columns">
            <TextField label="Email penerima" name="email" type="email" maxLength={254} autoComplete="off" required error={field("email")} />
            {admin && (
              <SelectField label="Peran" name="role" defaultValue="TEACHER" onChange={(event) => setRole(event.target.value as Role)} error={field("role")}>
                <option value="TEACHER">{roleLabel.TEACHER}</option>
                <option value="OPERATOR">{roleLabel.OPERATOR}</option>
                <option value="ADMIN">{roleLabel.ADMIN}</option>
              </SelectField>
            )}
          </div>
          {role === "ADMIN" && (
            <PasswordField
              label="Kata sandi Anda"
              name="currentPassword"
              autoComplete="current-password"
              required
              hint="Mengangkat admin perlu dikonfirmasi."
              error={field("currentPassword")}
            />
          )}
          <label className="check">
            <input type="checkbox" name="sendEmail" defaultChecked />
            <span>Kirim undangan lewat email</span>
          </label>
          <button className="btn btn-primary" disabled={busy}>
            <EnvelopeSimpleOpenIcon size={18} aria-hidden /> {busy ? "Membuat…" : "Buat undangan"}
          </button>
        </>
      )}
    </Form>
  );
}

export function Invitations() {
  const { school, reload: reloadSchool } = useSchool();
  const state = useLoad("invitations", () => call(api.GET("/api/v1/school/invitations")));
  const { run, busy, error } = useAction();
  const [sent, setSent] = useState<Sent>();
  const [all, setAll] = useState(false);
  const [revoking, setRevoking] = useState<Invitation>();
  const admin = school.role === "ADMIN";
  const refresh = () => {
    state.reload();
    reloadSchool();
  };
  const show = (result: Sent) => {
    setSent(result);
    refresh();
  };
  // The renewed link replaces the old one and starts another seven days.
  const renew = ({ id }: Invitation) =>
    run(async () => {
      show(await call(api.POST("/api/v1/school/invitations/{id}/renewal", { params: { path: { id } }, body: { sendEmail: true } })));
      window.scrollTo({ top: 0 });
    });
  return (
    <>
      {sent ? <SentLink key={sent.link} sent={sent} onClose={() => setSent(undefined)} /> : <InviteForm admin={admin} onSent={show} />}
      <section className="stack">
        <div className="row row-between">
          <h2 className="heading" id="daftar-undangan">
            <TicketIcon size={18} aria-hidden /> Daftar undangan
          </h2>
          <fieldset>
            <legend className="sr-only">Tampilkan undangan</legend>
            <div className="segment">
              <label>
                <input type="radio" name="filter" checked={!all} onChange={() => setAll(false)} />
                Aktif
              </label>
              <label>
                <input type="radio" name="filter" checked={all} onChange={() => setAll(true)} />
                Semua
              </label>
            </div>
          </fieldset>
        </div>
        <ErrorNotice error={error} />
        <Ready state={state}>
          {({ items }) => {
            const shown = items.filter((invitation) => all || invitation.status === "open");
            if (shown.length === 0) {
              return (
                <div className="state">
                  <p>{all ? "Belum ada undangan." : "Tidak ada undangan aktif."}</p>
                </div>
              );
            }
            return (
              <div className="table-frame" role="region" aria-labelledby="daftar-undangan" tabIndex={0}>
                <table className="table table-cards">
                  <thead>
                    <tr>
                      <th scope="col">Undangan</th>
                      <th scope="col">Peran</th>
                      <th scope="col">Berlaku sampai</th>
                      <th scope="col">Status</th>
                      <th scope="col">
                        <span className="sr-only">Tindakan</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((invitation) => {
                      const [label, badge] = statusLabel[invitation.status];
                      const manages = admin || invitation.role === "TEACHER";
                      return (
                        <tr key={invitation.id}>
                          <th scope="row">
                            <div className="person">{invitation.email}</div>
                          </th>
                          <td data-label="Peran">{roleLabel[invitation.role]}</td>
                          <td data-label="Berlaku sampai">{mediumDate(invitation.expiresAt)}</td>
                          <td data-label="Status">
                            <span className={badge}>{label}</span>
                          </td>
                          <td>
                            {manages && (invitation.status === "open" || invitation.status === "expired") && (
                              <div className="actions">
                                <button type="button" className="btn btn-small" aria-label={`Kirim ulang ke ${invitation.email}`} disabled={busy} onClick={() => renew(invitation)}>
                                  <PaperPlaneTiltIcon size={16} aria-hidden /> Kirim ulang
                                </button>
                                <button type="button" className="btn btn-small btn-danger" aria-label={`Cabut ${invitation.email}`} onClick={() => setRevoking(invitation)}>
                                  <ProhibitIcon size={16} aria-hidden /> Cabut
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          }}
        </Ready>
      </section>
      {revoking && (
        <Confirm
          title={`Cabut undangan ${revoking.email}?`}
          body={<p>Undangan tidak dapat dipakai lagi.</p>}
          action="Cabut undangan"
          danger
          onClose={() => setRevoking(undefined)}
          onConfirm={async () => {
            await call(api.DELETE("/api/v1/school/invitations/{id}", { params: { path: { id: revoking.id } } }));
            if (sent?.invitation.id === revoking.id) setSent(undefined);
            refresh();
          }}
        />
      )}
    </>
  );
}
