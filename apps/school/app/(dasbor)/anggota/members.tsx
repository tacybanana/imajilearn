"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Confirm, Dialog, Form, PasswordField, Ready, SelectField, mediumDate, text, useLoad } from "@imajilearn/ui";
import { roleLabel, type Role } from "@imajilearn/ui/school";
import { IdentificationCardIcon, SignOutIcon, UserGearIcon, UserMinusIcon, UsersIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useSchool } from "../school-frame";

type Member = Schemas["MemberView"];
type Open = { kind: "role" | "remove"; member: Member } | { kind: "leave" };

function RoleForm({ member, onSaved, onClose }: { member: Member; onSaved: () => void; onClose: () => void }) {
  const [role, setRole] = useState<Role>(member.role);
  const save = (data: FormData) =>
    call(
      api.PATCH("/api/v1/school/members/{id}", {
        params: { path: { id: member.id } },
        body: { role: text(data, "role") as Role, version: member.version, currentPassword: String(data.get("currentPassword") ?? "") },
      }),
    ).then(onSaved);
  return (
    <Form onSubmit={save}>
      {({ busy, field }) => (
        <>
          <SelectField
            label="Peran"
            name="role"
            defaultValue={member.role}
            onChange={(event) => setRole(event.target.value as Role)}
            hint="Admin mengatur sekolah dan peran. Operator mengelola undangan dan anggota guru."
          >
            {Object.entries(roleLabel).map(([role, label]) => (
              <option key={role} value={role}>
                {label}
              </option>
            ))}
          </SelectField>
          {role === "ADMIN" && member.role !== "ADMIN" && (
            <PasswordField
              label="Kata sandi Anda"
              name="currentPassword"
              autoComplete="current-password"
              required
              hint="Mengangkat admin perlu dikonfirmasi."
              error={field("currentPassword")}
            />
          )}
          <footer>
            <button type="button" className="btn" onClick={onClose}>
              Batal
            </button>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Memproses…" : "Simpan peran"}
            </button>
          </footer>
        </>
      )}
    </Form>
  );
}

export function Members() {
  const { school, reload: reloadSchool } = useSchool();
  const members = useLoad("members", () => call(api.GET("/api/v1/school/members")));
  const [open, setOpen] = useState<Open>();
  const admin = school.role === "ADMIN";
  const close = () => setOpen(undefined);
  const refresh = () => {
    members.reload();
    reloadSchool();
  };
  return (
    <Ready state={members}>
      {({ items }) => {
        const own = items.find((member) => member.id === school.membershipId);
        return (
          <>
            <section className="stack">
              <h2 className="heading" id="aktif">
                <UsersIcon size={18} aria-hidden /> Anggota aktif <span className="badge">{items.length}</span>
              </h2>
              <div className="table-frame" role="region" aria-labelledby="aktif" tabIndex={0}>
                <table className="table table-cards">
                  <thead>
                    <tr>
                      <th scope="col">Nama</th>
                      <th scope="col">Peran</th>
                      <th scope="col">Bergabung</th>
                      <th scope="col">
                        <span className="sr-only">Tindakan</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((member) => (
                      <tr key={member.id}>
                        <th scope="row">
                          <div className="person">
                            {member.name}
                            {member === own && " (Anda)"}
                            <span>{member.email}</span>
                          </div>
                        </th>
                        <td data-label="Peran">
                          <span className={member.role === "TEACHER" ? "badge" : "badge badge-accent"}>{roleLabel[member.role]}</span>
                        </td>
                        <td data-label="Bergabung">{mediumDate(member.joinedAt)}</td>
                        <td>
                          <div className="actions">
                            {admin && (
                              <button type="button" className="btn btn-small" aria-label={`Ubah peran ${member.name}`} onClick={() => setOpen({ kind: "role", member })}>
                                <UserGearIcon size={16} aria-hidden /> Ubah peran
                              </button>
                            )}
                            {member !== own && (admin || member.role === "TEACHER") && (
                              <button
                                type="button"
                                className="btn btn-small btn-danger"
                                aria-label={`Keluarkan ${member.name}`}
                                onClick={() => setOpen({ kind: "remove", member })}
                              >
                                <UserMinusIcon size={16} aria-hidden /> Keluarkan
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            {own && (
              <section className="card row row-between">
                <div>
                  <h2 className="heading">
                    <IdentificationCardIcon size={18} aria-hidden /> Keanggotaan saya
                  </h2>
                  <p className="muted mono">
                    {roleLabel[own.role]} sejak {mediumDate(own.joinedAt)}
                  </p>
                </div>
                <button type="button" className="btn btn-danger" onClick={() => setOpen({ kind: "leave" })}>
                  <SignOutIcon size={18} aria-hidden /> Keluar dari sekolah
                </button>
              </section>
            )}
            {open?.kind === "role" && (
              <Dialog title={`Ubah peran ${open.member.name}`} onClose={close}>
                <RoleForm
                  member={open.member}
                  onClose={close}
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
                body={<p>Akses ke data sekolah dihentikan. Materi pribadi anggota tidak terhapus.</p>}
                action="Keluarkan anggota"
                danger
                onClose={close}
                onConfirm={() => call(api.DELETE("/api/v1/school/members/{id}", { params: { path: { id: open.member.id } } })).then(refresh)}
              />
            )}
            {open?.kind === "leave" && (
              <Confirm
                title={`Keluar dari ${school.name}?`}
                body={<p>Anda memerlukan undangan baru untuk bergabung kembali. Materi pribadi Anda tidak terhapus.</p>}
                action="Keluar dari sekolah"
                danger
                onClose={close}
                onConfirm={() => call(api.DELETE("/api/v1/school/membership")).then(reloadSchool)}
              />
            )}
          </>
        );
      }}
    </Ready>
  );
}
