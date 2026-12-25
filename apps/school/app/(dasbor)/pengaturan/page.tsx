"use client";

import { api, call } from "@imajilearn/api-client";
import { Form, Notice, PageHeader } from "@imajilearn/ui";
import { useState } from "react";
import { ProfileFields, readProfile } from "../../profile-fields";
import { useSchool } from "../school-frame";

export default function SettingsPage() {
  const { school, reload } = useSchool();
  const [saved, setSaved] = useState(false);
  if (school.role !== "ADMIN") return <Notice tone="warning">Hanya admin yang dapat mengubah profil sekolah.</Notice>;
  return (
    <>
      <PageHeader title="Profil sekolah" />
      <section className="card">
        <Form
          onSubmit={async (data) => {
            setSaved(false);
            await call(api.PUT("/api/v1/school", { body: { ...readProfile(data), operatorSeesTeachers: data.has("operatorSeesTeachers"), version: school.version } }));
            setSaved(true);
            reload();
          }}
        >
          {({ busy, field }) => (
            <>
              <ProfileFields field={field} value={school} />
              <label className="check">
                <input type="checkbox" name="operatorSeesTeachers" defaultChecked={school.operatorSeesTeachers} />
                Operator dapat melihat rekap per guru
              </label>
              <button className="btn btn-primary" disabled={busy}>
                Simpan profil
              </button>
              {saved && <Notice tone="success">Profil sekolah tersimpan.</Notice>}
            </>
          )}
        </Form>
      </section>
    </>
  );
}
