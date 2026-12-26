"use client";

import { api, call } from "@imajilearn/api-client";
import { Form } from "@imajilearn/ui";
import { ArrowClockwiseIcon, BuildingsIcon, FloppyDiskIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { ProfileFields, readProfile } from "../profile-fields";
import { useSchool } from "../school-frame";
import { NpsnProof } from "./npsn-proof";

export function SettingsForm() {
  const { school, reload } = useSchool();
  const [saved, setSaved] = useState(false);
  return (
    <div className="narrow stack" onInput={() => setSaved(false)}>
      <Form
        // A newer version of the school replaces what is on screen.
        key={school.version}
        className="stack"
        onSubmit={async (data) => {
          await call(api.PUT("/api/v1/school", { body: { ...readProfile(data), operatorSeesTeachers: data.has("operatorSeesTeachers"), version: school.version } }));
          setSaved(true);
          reload();
        }}
      >
        {({ busy, error, field }) => (
          <>
            <section className="card form">
              <h2 className="heading">
                <BuildingsIcon size={18} aria-hidden /> Profil sekolah
              </h2>
              <ProfileFields field={field} value={school} />
            </section>
            <section className="card stack">
              <h2 className="heading">
                <ShieldCheckIcon size={18} aria-hidden /> Akses operator
              </h2>
              <label className="check">
                <input type="checkbox" name="operatorSeesTeachers" defaultChecked={school.operatorSeesTeachers} />
                <span>Operator dapat melihat pemantauan per guru</span>
              </label>
            </section>
            <div className="row">
              <button className="btn btn-primary" disabled={busy}>
                <FloppyDiskIcon size={18} aria-hidden /> {busy ? "Menyimpan…" : "Simpan perubahan"}
              </button>
              {error?.status === 409 && (
                <button type="button" className="btn" onClick={reload}>
                  <ArrowClockwiseIcon size={18} aria-hidden /> Muat versi terbaru
                </button>
              )}
              <span className="muted" role="status">
                {saved && "Tersimpan."}
              </span>
            </div>
          </>
        )}
      </Form>
      <NpsnProof />
    </div>
  );
}
