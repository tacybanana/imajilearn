"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Confirm, Dialog, Empty, Form, Notice, PageHeader, Ready, SearchField, SelectField, TextField, dateTime, longDate, text, useAction, useLoad } from "@imajilearn/ui";
import { roleLabel, type Role } from "@imajilearn/ui/school";
import { CheckIcon, CopyIcon, LinkIcon, PaperPlaneTiltIcon, ProhibitIcon, UserGearIcon, UserMinusIcon, UserPlusIcon, WhatsappLogoIcon } from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useSchool } from "../school-frame";

type Member = Schemas["MemberView"];
type Invitation = Schemas["Invitation"];
type Sent = Schemas["SentInvitation"];
type Open = { kind: "invite" } | { kind: "sent"; sent: Sent } | { kind: "role" | "remove"; member: Member } | { kind: "renew" | "revoke"; invitation: Invitation };

const statusLabel: Record<Invitation["status"], [string, string]> = {
  open: ["Berlaku", "badge-accent"],
  claimed: ["Diterima", "badge-success"],
  revoked: ["Dicabut", ""],
  expired: ["Kedaluwarsa", "badge-warning"],
};

function SentLink({ sent }: { sent: Sent }) {
  const [copied, setCopied] = useState(false);
  const message = `Undangan bergabung di ImajiLearn sebagai ${roleLabel[sent.invitation.role]}: ${sent.link}`;
  return (
    <div className="stack">
      <Notice tone={sent.emailed ? "success" : "info"}>
        {sent.emailed ? `Email terkirim ke ${sent.invitation.email}.` : `Kirim tautan ini ke pemilik ${sent.invitation.email}.`} Berlaku sampai {longDate(sent.invitation.expiresAt)}.
      </Notice>
      <TextField label="Tautan undangan" readOnly value={sent.link} hint="Tautan hanya tampil sekali." onFocus={(event) => event.target.select()} />
      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={() => void navigator.clipboard.writeText(sent.link).then(() => setCopied(true))}>
          {copied ? <CheckIcon size={20} aria-hidden /> : <CopyIcon size={20} aria-hidden />} {copied ? "Tautan tersalin" : "Salin tautan"}
        </button>
        <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
          <WhatsappLogoIcon size={20} aria-hidden /> Kirim lewat WhatsApp
        </a>
      </div>
    </div>
  );
}

function InviteForm({ admin, onSent }: { admin: boolean; onSent: (sent: Sent) => void }) {
  return (
    <Form
      onSubmit={async (data) => {
        const body = { email: text(data, "email"), role: (text(data, "role") || "TEACHER") as Role, sendEmail: data.has("sendEmail") };
        onSent(await call(api.POST("/api/v1/school/invitations", { body })));
      }}
    >
      {({ busy, field }) => (
        <>
          <TextField label="Email staf" name="email" type="email" required data-autofocus error={field("email")} />
          {admin && (
            <SelectField label="Peran" name="role" defaultValue="TEACHER">
              {Object.entries(roleLabel)
                .reverse()
                .map(([role, label]) => (
                  <option key={role} value={role}>
                    {label}
                  </option>
                ))}
            </SelectField>
          )}
          <label className="check">
            <input type="checkbox" name="sendEmail" defaultChecked />
            Kirim undangan lewat email
          </label>
          <button className="btn btn-primary" disabled={busy}>
            <PaperPlaneTiltIcon size={20} aria-hidden /> Buat undangan
          </button>
        </>
      )}
    </Form>
  );
}

function RenewForm({ invitation, onSent }: { invitation: Invitation; onSent: (sent: Sent) => void }) {
  const { run, busy, error } = useAction();
  const renew = (sendEmail: boolean) =>
    run(async () => onSent(await call(api.POST("/api/v1/school/invitations/{id}/renewal", { params: { path: { id: invitation.id } }, body: { sendEmail } }))));
  return (
    <div className="stack">
      <p>Tautan lama untuk {invitation.email} berhenti berlaku dan masa tujuh hari dimulai lagi.</p>
      {error && <Notice tone="danger">{error.message}</Notice>}
      <div className="actions">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => renew(true)}>
          <PaperPlaneTiltIcon size={20} aria-hidden /> Kirim ulang email
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => renew(false)}>
          <LinkIcon size={20} aria-hidden /> Buat tautan saja
        </button>
      </div>
    </div>
  );
}

function RoleForm({ member, onSaved }: { member: Member; onSaved: () => void }) {
  return (
    <Form onSubmit={(data) => call(api.PATCH("/api/v1/school/members/{id}", { params: { path: { id: member.id } }, body: { role: text(data, "role") as Role, version: member.version } })).then(onSaved)}>
      {({ busy }) => (
        <>
          <SelectField label={`Peran ${member.name}`} name="role" defaultValue={member.role}>
            {Object.entries(roleLabel).map(([role, label]) => (
              <option key={role} value={role}>
                {label}
              </option>
            ))}
          </SelectField>
          <button className="btn btn-primary" disabled={busy}>
            Simpan peran
          </button>
        </>
      )}
    </Form>
  );
}

export function Members() {
  const { school, reload: reloadSchool } = useSchool();
  const params = useSearchParams();
  const members = useLoad("members", () => call(api.GET("/api/v1/school/members")));
  const invitations = useLoad("invitations", () => call(api.GET("/api/v1/school/invitations")));
  const [open, setOpen] = useState<Open | undefined>(params.has("undang") ? { kind: "invite" } : undefined);
  const [query, setQuery] = useState("");
  useEffect(() => {
    // A reload should not open the form again.
    if (params.has("undang")) window.history.replaceState(null, "", "/anggota");
  }, [params]);
  const admin = school.role === "ADMIN";
  const manages = (role: Role) => admin || role === "TEACHER";
  const refresh = () => {
    members.reload();
    invitations.reload();
    reloadSchool();
  };
  const close = () => setOpen(undefined);
  const sent = (result: Sent) => {
    setOpen({ kind: "sent", sent: result });
    refresh();
  };
  return (
    <>
      <PageHeader title="Anggota" meta={`${school.seats.used} staf dan ${school.seats.reserved} undangan memakai ${school.seats.limit} kursi`}>
        <button type="button" className="btn btn-primary" onClick={() => setOpen({ kind: "invite" })}>
          <UserPlusIcon size={20} aria-hidden /> Undang staf
        </button>
      </PageHeader>
      <Ready state={members}>
        {({ items }) => {
          const shown = items.filter((m) => `${m.name} ${m.email}`.toLowerCase().includes(query.toLowerCase()));
          return (
            <>
              <div className="toolbar">
                <SearchField label="Cari nama atau email" value={query} onChange={(event) => setQuery(event.target.value)} />
              </div>
              {shown.length === 0 ? (
                <Empty title={`Tidak ada anggota yang cocok dengan "${query}".`} />
              ) : (
                <div className="table-frame">
                  <table className="table table-cards">
                    <thead>
                      <tr>
                        <th scope="col">Nama</th>
                        <th scope="col">Email</th>
                        <th scope="col">Peran</th>
                        <th scope="col">Bergabung</th>
                        <td />
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((member) => (
                        <tr key={member.id}>
                          <th scope="row">{member.name}</th>
                          <td data-label="Email">{member.email}</td>
                          <td data-label="Peran">{roleLabel[member.role]}</td>
                          <td data-label="Bergabung">{longDate(member.joinedAt)}</td>
                          <td>
                            <span className="actions">
                              {admin && (
                                <button type="button" className="btn btn-small" onClick={() => setOpen({ kind: "role", member })}>
                                  <UserGearIcon size={18} aria-hidden /> Ubah peran
                                </button>
                              )}
                              {manages(member.role) && member.id !== school.membershipId && (
                                <button type="button" className="btn btn-small" onClick={() => setOpen({ kind: "remove", member })}>
                                  <UserMinusIcon size={18} aria-hidden /> Keluarkan
                                </button>
                              )}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          );
        }}
      </Ready>
      <section className="section" aria-labelledby="undangan">
        <h2 id="undangan">Undangan</h2>
        <Ready state={invitations}>
          {({ items }) =>
            items.length === 0 ? (
              <Empty title="Belum ada undangan." />
            ) : (
              <div className="table-frame">
                <table className="table table-cards">
                  <thead>
                    <tr>
                      <th scope="col">Email</th>
                      <th scope="col">Peran</th>
                      <th scope="col">Status</th>
                      <th scope="col">Berlaku sampai</th>
                      <td />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((invitation) => {
                      const [label, tone] = statusLabel[invitation.status];
                      return (
                        <tr key={invitation.id}>
                          <th scope="row">{invitation.email}</th>
                          <td data-label="Peran">{roleLabel[invitation.role]}</td>
                          <td data-label="Status">
                            <span className={`badge ${tone}`}>{label}</span>
                          </td>
                          <td data-label="Berlaku sampai">{dateTime(invitation.expiresAt)}</td>
                          <td>
                            {(invitation.status === "open" || invitation.status === "expired") && manages(invitation.role) && (
                              <span className="actions">
                                <button type="button" className="btn btn-small" onClick={() => setOpen({ kind: "renew", invitation })}>
                                  <PaperPlaneTiltIcon size={18} aria-hidden /> Kirim ulang
                                </button>
                                <button type="button" className="btn btn-small" onClick={() => setOpen({ kind: "revoke", invitation })}>
                                  <ProhibitIcon size={18} aria-hidden /> Cabut
                                </button>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          }
        </Ready>
      </section>
      {open?.kind === "invite" && (
        <Dialog title="Undang staf" onClose={close}>
          <InviteForm admin={admin} onSent={sent} />
        </Dialog>
      )}
      {open?.kind === "sent" && (
        <Dialog title="Undangan siap" onClose={close}>
          <SentLink sent={open.sent} />
        </Dialog>
      )}
      {open?.kind === "renew" && (
        <Dialog title="Kirim ulang undangan" onClose={close}>
          <RenewForm invitation={open.invitation} onSent={sent} />
        </Dialog>
      )}
      {open?.kind === "role" && (
        <Dialog title="Ubah peran" onClose={close}>
          <RoleForm
            member={open.member}
            onSaved={() => {
              refresh();
              close();
            }}
          />
        </Dialog>
      )}
      {open?.kind === "remove" && (
        <Confirm
          title={`Keluarkan ${open.member.name}?`}
          body="Akses ke data sekolah berhenti sekarang. Nilai, presensi, dan jurnal yang sudah dibuat tetap menjadi arsip sekolah."
          action="Keluarkan"
          danger
          onClose={close}
          onConfirm={() => call(api.DELETE("/api/v1/school/members/{id}", { params: { path: { id: open.member.id } } })).then(refresh)}
        />
      )}
      {open?.kind === "revoke" && (
        <Confirm
          title="Cabut undangan?"
          body={`Tautan untuk ${open.invitation.email} berhenti berlaku dan kursinya terbuka lagi.`}
          action="Cabut undangan"
          danger
          onClose={close}
          onConfirm={() => call(api.DELETE("/api/v1/school/invitations/{id}", { params: { path: { id: open.invitation.id } } })).then(refresh)}
        />
      )}
    </>
  );
}
