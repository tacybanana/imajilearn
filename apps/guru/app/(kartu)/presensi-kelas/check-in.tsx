"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Form, TextField, text } from "@imajilearn/ui";
import { useFragment } from "@imajilearn/ui/auth";
import { Camera } from "@imajilearn/ui/official";
import { useState } from "react";

type Status = Schemas["Claimed"]["status"];

const outcome: Record<Status, string> = {
  present: "Kehadiran tercatat.",
  already_present: "Kehadiran sudah tercatat.",
  manual_kept: "Status yang diisi guru tetap berlaku.",
};

export function CheckIn() {
  const linked = useFragment("sesi");
  const [scanned, setScanned] = useState("");
  const [unreadable, setUnreadable] = useState(false);
  const [status, setStatus] = useState<Status>();
  const session = linked || scanned;
  const read = (value: string) => {
    const url = URL.canParse(value) ? new URL(value) : undefined;
    const token = url?.origin === window.location.origin && url.pathname === "/presensi-kelas" ? new URLSearchParams(url.hash.slice(1)).get("sesi") : null;
    setUnreadable(!token);
    if (token) setScanned(token);
  };
  const submit = async (data: FormData) => {
    setStatus(undefined);
    setStatus((await call(api.POST("/api/v1/attendance/claims", { body: { session, pass: text(data, "pass") } }))).status);
  };
  return (
    <>
      <h1>Presensi kelas</h1>
      {linked === "" && !scanned && (
        <>
          <Camera onRead={read} />
          <p>Pindai QR yang ditampilkan guru untuk membuka sesi.</p>
          {unreadable && <p role="alert">Arahkan kamera ke QR sesi dari guru.</p>}
        </>
      )}
      {session && (
        <Form onSubmit={submit}>
          {({ busy, field }) => (
            <>
              <TextField label="Kode pribadi dari sekolah" name="pass" type="password" minLength={8} maxLength={100} autoComplete="off" required error={field("pass")} />
              <div className="actions">
                <button className="btn btn-primary" disabled={busy}>
                  {busy ? "Mencatat…" : "Catat hadir"}
                </button>
              </div>
              {status && <p role="status">{outcome[status]}</p>}
            </>
          )}
        </Form>
      )}
    </>
  );
}
