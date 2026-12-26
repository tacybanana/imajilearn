"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { ErrorNotice, Ready, SelectField, TextField, asApiError, useAction, useLoad } from "@imajilearn/ui";
import { Camera, QrCode, StatusSelect, attendanceEntries, attendanceLabel, clock, schoolYear, zoneLabel } from "@imajilearn/ui/official";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

type Day = Schemas["AttendanceDay"];
type Session = Schemas["AttendanceSession"];
type Run = ReturnType<typeof useAction>["run"];

const outcome: Record<Schemas["ScanResult"]["status"], string> = { present: "Hadir tercatat", already_present: "Sudah hadir", manual_kept: "Status manual dipertahankan" };

function Scanner({ classId, busy, run, onScan }: { classId: string; busy: boolean; run: Run; onScan: (message: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const scan = (card: string) => {
    if (busy || !card.trim()) return false;
    void run(async () => {
      const { name, status } = await call(api.POST("/api/v1/school/classes/{id}/attendance/scans", { params: { path: { id: classId } }, body: { card } }));
      onScan(`${name} · ${outcome[status]}`);
    }).then(() => {
      // A USB scanner types the next card into the same field.
      if (input.current) input.current.value = "";
      input.current?.focus();
    });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    scan(input.current?.value ?? "");
  };
  return (
    <section className="panel">
      <h2>Pindai kartu siswa</h2>
      <Camera onRead={scan} />
      <form className="stack" onSubmit={submit}>
        <TextField label="Kode kartu siswa" ref={input} name="card" autoComplete="off" maxLength={100} required />
        <button className="btn btn-primary" disabled={busy}>
          Catat hadir
        </button>
      </form>
    </section>
  );
}

function SessionQr({ data, session, busy, run, onChange }: { data: Day; session?: Session; busy: boolean; run: Run; onChange: (session?: Session) => void }) {
  const path = { params: { path: { id: data.class.id } } };
  const open = () => run(async () => onChange(await call(api.POST("/api/v1/school/classes/{id}/attendance/session", path))));
  const close = () =>
    run(async () => {
      await call(api.DELETE("/api/v1/school/classes/{id}/attendance/session", path));
      onChange();
    });
  return (
    <section className="panel">
      <h2>QR sesi kelas</h2>
      {session ? (
        <>
          <QrCode value={`${window.location.origin}/presensi-kelas#sesi=${session.token}`} label="QR presensi sesi kelas" />
          <p>
            Berlaku sampai {new Date(session.expiresAt).toLocaleTimeString("id-ID", { timeZone: data.timezone, hour: "2-digit", minute: "2-digit", second: "2-digit" })}{" "}
            {zoneLabel(data.timezone)}.
          </p>
          <button type="button" className="btn" disabled={busy} onClick={close}>
            Tutup sesi
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-primary" disabled={busy} onClick={open}>
          Tampilkan QR 5 menit
        </button>
      )}
    </section>
  );
}

function Manual({ start, busy, run, onSaved, onClose }: { start: Day; busy: boolean; run: Run; onSaved: () => void; onClose: () => void }) {
  const before = new Map(start.marks.map((mark) => [mark.studentId, mark.status as string]));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const entries = attendanceEntries(new FormData(event.currentTarget), start.roster, before);
    if (entries.length === 0) return onClose();
    void run(async () => {
      await call(api.PUT("/api/v1/school/classes/{id}/attendance/{day}", { params: { path: { id: start.class.id, day: start.day } }, body: { entries } }));
      onSaved();
    });
  };
  return (
    <form className="stack" onSubmit={submit}>
      {start.roster
        .filter((student) => student.active)
        .map((student) => (
          <div key={student.id} className="field">
            <label htmlFor={`manual-${student.id}`}>{student.name}</label>
            <StatusSelect id={`manual-${student.id}`} name={student.id} status={before.get(student.id)} disabled={busy} />
          </div>
        ))}
      <button className="btn btn-primary" disabled={busy}>
        Simpan presensi manual
      </button>
      <button type="button" className="btn" disabled={busy} onClick={onClose}>
        Batal
      </button>
    </form>
  );
}

function Capture({ classId }: { classId: string }) {
  const state = useLoad(classId, () => call(api.GET("/api/v1/school/classes/{id}/attendance", { params: { path: { id: classId } } })));
  const { reload } = state;
  const { run, busy, error } = useAction();
  const [opened, setOpened] = useState<Session>();
  const [manual, setManual] = useState<Day>();
  const [message, setMessage] = useState("");
  const session = state.data?.live && opened;
  const polling = Boolean(session);
  useEffect(() => {
    const timer = setInterval(reload, polling ? 4000 : 15_000);
    return () => clearInterval(timer);
  }, [polling, reload]);
  useEffect(() => {
    if (!opened) return;
    const timer = setTimeout(() => setOpened(undefined), Math.max(0, Date.parse(opened.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [opened]);
  // Every action may have found that the lesson ended or access was withdrawn, so the page reads the state again.
  const act: Run = async (action) => {
    setMessage("");
    const ok = await run(action);
    reload();
    return ok;
  };
  return (
    <>
      <ErrorNotice error={error} />
      <Ready state={state}>
        {(data) => {
          const roster = data.roster.filter((student) => student.active);
          const status = new Map(data.marks.map((mark) => [mark.studentId, mark.status]));
          return (
            <>
              <p>
                {data.live
                  ? `${data.live.subject} · ${clock(data.live.start)}–${clock(data.live.end)} ${zoneLabel(data.timezone)}`
                  : "Di luar jam pelajaran. Presensi manual tetap tersedia."}
              </p>
              {message && <p role="status">{message}</p>}
              {data.live && (
                <div className="panels">
                  <Scanner classId={classId} busy={busy} run={act} onScan={setMessage} />
                  <SessionQr data={data} session={session} busy={busy} run={act} onChange={setOpened} />
                </div>
              )}
              <section className="panel">
                <h2>Presensi hari ini</h2>
                {data.class.access === "full" && <Link href={`/kelas-resmi?kelas=${classId}`}>Koreksi H/S/I/A di Kelas Resmi</Link>}
                <button type="button" className="btn" disabled={busy} onClick={reload}>
                  Muat ulang presensi
                </button>
                {manual ? (
                  <Manual
                    start={manual}
                    busy={busy}
                    run={act}
                    onClose={() => setManual(undefined)}
                    onSaved={() => {
                      setManual(undefined);
                      setMessage("Presensi manual tersimpan.");
                    }}
                  />
                ) : (
                  <>
                    <button type="button" className="btn" disabled={busy || roster.length === 0} onClick={() => setManual(data)}>
                      Isi H/S/I/A manual
                    </button>
                    <ul className="panel-list">
                      {roster.map((student) => {
                        const mark = status.get(student.id);
                        return (
                          <li key={student.id}>
                            <span>
                              {student.rollNumber}. {student.name}
                            </span>
                            <span>{mark ? attendanceLabel[mark] : "Belum diisi"}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </section>
            </>
          );
        }}
      </Ready>
    </>
  );
}

export function OfficialAttendance() {
  const router = useRouter();
  const wanted = useSearchParams().get("kelas");
  const state = useLoad("official classes", () =>
    call(api.GET("/api/v1/school/classes")).catch((error: unknown) => {
      if (asApiError(error).status === 404) return { items: [] };
      throw error;
    }),
  );
  return (
    <Ready state={state}>
      {({ items }) => {
        const current = items.find((item) => item.id === wanted) ?? items[0];
        if (!current) return <p>Belum ada kelas yang ditugaskan.</p>;
        return (
          <>
            <SelectField label="Kelas" value={current.id} onChange={(event) => router.replace(`/kelas/presensi-resmi?kelas=${event.target.value}`, { scroll: false })}>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {schoolYear(item.academicYear)}
                </option>
              ))}
            </SelectField>
            <Capture key={current.id} classId={current.id} />
          </>
        );
      }}
    </Ready>
  );
}
