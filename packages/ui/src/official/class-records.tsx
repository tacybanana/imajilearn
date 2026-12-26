"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { useId, useState, type ReactNode } from "react";
import { Form, SelectField, TextArea, TextField, text } from "../controls";
import { localDay, mediumDate } from "../format";
import { useLoad } from "../hooks";
import { Ready } from "../states";
import { attendanceLabel, schoolYear, type AttendanceStatus } from "./calendar";

type Detail = Schemas["OfficialClassDetail"];
type Student = Schemas["OfficialStudent"];

const kinds = { ATTENDANCE: "Presensi", GRADE: "Nilai", JOURNAL: "Jurnal" } as const;
type Kind = keyof typeof kinds;

/** One saved record, whichever of the three kinds it is. */
type Entry = { key: string; kind: Kind; day: string; title?: string; note?: string; version?: number; recordedBy: string; values: Map<string, string> };

const attendanceKey = (day: string) => `ATTENDANCE:${day}`;
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function ClassSelect({ items, value, onChange }: { items: Schemas["OfficialClass"][]; value: string; onChange: (id: string) => void }) {
  return (
    <SelectField label="Pilih kelas" value={value} onChange={(event) => onChange(event.target.value)}>
      {items.map((item) => (
        <option key={item.id} value={item.id}>
          {item.name} · {schoolYear(item.academicYear)}
        </option>
      ))}
    </SelectField>
  );
}

export function StudentTable({ roster, onEdit }: { roster: Student[]; onEdit?: (student: Student) => void }) {
  if (roster.length === 0) return <p className="muted">Belum ada siswa.</p>;
  return (
    <div className="table-frame" role="region" aria-label="Daftar siswa" tabIndex={0}>
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Nama</th>
            <th scope="col">No. absen</th>
            <th scope="col">Status</th>
            {onEdit && <th scope="col">Tindakan</th>}
          </tr>
        </thead>
        <tbody>
          {roster.map((student) => (
            <tr key={student.id}>
              <th scope="row">{student.name}</th>
              <td>{student.rollNumber}</td>
              <td>{student.active ? "Aktif" : "Tidak aktif"}</td>
              {onEdit && (
                <td>
                  <button className="btn btn-small" type="button" aria-label={`Ubah ${student.name}`} onClick={() => onEdit(student)}>
                    Ubah
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StatusSelect({ status, ...select }: { status?: string; name: string; id?: string; "aria-label"?: string; disabled?: boolean }) {
  return (
    <select className="input" defaultValue={status ?? ""} {...select}>
      <option value="">Belum diisi</option>
      {Object.entries(attendanceLabel).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

function EntryGrid({ roster, kind, values, editable }: { roster: Student[]; kind: Kind; values?: Map<string, string>; editable?: boolean }) {
  const shown = roster.filter((student) => values?.has(student.id) || (editable && student.active));
  if (shown.length === 0) return <p className="muted">Belum ada isian siswa.</p>;
  return (
    <div className="table-frame" role="region" aria-label={kinds[kind]} tabIndex={0}>
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Siswa</th>
            <th scope="col">{kinds[kind]}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map(({ id, name, rollNumber, active }) => {
            const value = values?.get(id);
            const field = { name: id, "aria-label": `${kinds[kind]} ${name}` };
            return (
              <tr key={id}>
                <th scope="row">
                  {name} ({rollNumber})
                </th>
                <td>
                  {!editable || !active ? (
                    kind === "ATTENDANCE" ? (
                      attendanceLabel[value as AttendanceStatus]
                    ) : (
                      number.format(Number(value))
                    )
                  ) : kind === "ATTENDANCE" ? (
                    <StatusSelect status={value} {...field} />
                  ) : (
                    <input className="input" type="number" min={0} max={100} step={0.01} defaultValue={value} {...field} />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Builds the changed attendance entries of a form. The API refuses them when someone else changed a status meanwhile. */
export const attendanceEntries = (data: FormData, roster: Student[], before?: Map<string, string>) =>
  roster
    .filter((student) => student.active)
    .map((student) => ({ studentId: student.id, previous: (before?.get(student.id) ?? "") as AttendanceStatus | "", status: text(data, student.id) as AttendanceStatus | "" }))
    .filter((entry) => entry.status !== entry.previous);

async function save(detail: Detail, kind: Kind, entry: Entry | undefined, data: FormData) {
  const id = entry?.key.split(":")[1] ?? "";
  const day = entry?.day ?? text(data, "day");
  const title = entry?.title ?? text(data, "title");
  const path = { id: detail.id };
  if (kind === "ATTENDANCE") {
    await call(
      api.PUT("/api/v1/school/classes/{id}/attendance/{day}", { params: { path: { ...path, day } }, body: { entries: attendanceEntries(data, detail.roster, entry?.values) } }),
    );
    return attendanceKey(day);
  }
  let items: { id: string; day: string; title: string }[];
  if (kind === "GRADE") {
    const scores = detail.roster.filter((student) => text(data, student.id)).map((student) => ({ studentId: student.id, value: Number(text(data, student.id)) }));
    const body = { day, title, scores };
    ({ items } = await call(
      entry
        ? api.PUT("/api/v1/school/classes/{id}/assessments/{assessmentId}", { params: { path: { ...path, assessmentId: id } }, body: { ...body, version: entry.version! } })
        : api.POST("/api/v1/school/classes/{id}/assessments", { params: { path }, body }),
    ));
  } else {
    const body = { day, title, note: text(data, "note") };
    ({ items } = await call(
      entry
        ? api.PUT("/api/v1/school/classes/{id}/journals/{journalId}", { params: { path: { ...path, journalId: id } }, body: { ...body, version: entry.version! } })
        : api.POST("/api/v1/school/classes/{id}/journals", { params: { path }, body }),
    ));
  }
  return `${kind}:${id || items.find((item) => item.day === day && item.title.toLowerCase() === title.replace(/\s+/g, " ").toLowerCase())?.id}`;
}

function EntryForm({ detail, entry, onSaved }: { detail: Detail; entry?: Entry; onSaved: (key: string) => void }) {
  const [kind, setKind] = useState<Kind>(entry?.kind ?? "ATTENDANCE");
  const first = `${detail.academicYear}-07-01`;
  const last = `${detail.academicYear + 1}-06-30`;
  const today = localDay();
  return (
    <Form className="stack" onSubmit={async (data) => onSaved(await save(detail, kind, entry, data))}>
      {({ busy, field }) => (
        <>
          {!entry && (
            <div className="columns">
              <SelectField label="Jenis catatan" value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
                {Object.entries(kinds).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Tanggal"
                name="day"
                type="date"
                min={first}
                max={last}
                defaultValue={today >= first && today <= last ? today : undefined}
                required
                error={field("day")}
              />
              {kind !== "ATTENDANCE" && <TextField label={kind === "GRADE" ? "Mapel dan penilaian" : "Topik"} name="title" maxLength={100} required error={field("title")} />}
            </div>
          )}
          {kind === "JOURNAL" ? (
            <TextArea label="Kegiatan pembelajaran" name="note" defaultValue={entry?.note} maxLength={1000} required error={field("note")} />
          ) : (
            <EntryGrid key={kind} roster={detail.roster} kind={kind} values={entry?.values} editable />
          )}
          {(field("scores") ?? field("entries")) && <p className="field-error">{field("scores") ?? field("entries")}</p>}
          <div>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan catatan"}
            </button>
          </div>
        </>
      )}
    </Form>
  );
}

/** Attendance, grades and journals of one class in a single list, newest first. */
export function ClassEntries({ detail, editable, reload }: { detail: Detail; editable?: boolean; reload: () => void }) {
  const picker = useId();
  const params = { params: { path: { id: detail.id } } };
  const saved = useLoad(`entries ${detail.id}`, async (): Promise<Entry[]> => {
    const [grades, journals] = await Promise.all([call(api.GET("/api/v1/school/classes/{id}/assessments", params)), call(api.GET("/api/v1/school/classes/{id}/journals", params))]);
    return [
      ...grades.items.map(({ id, scores, ...item }) => ({
        ...item,
        kind: "GRADE" as const,
        key: `GRADE:${id}`,
        values: new Map(scores.map((score) => [score.studentId, String(score.value)])),
      })),
      ...journals.items.map(({ id, ...item }) => ({ ...item, kind: "JOURNAL" as const, key: `JOURNAL:${id}`, values: new Map<string, string>() })),
    ];
  });
  const [picked, setPicked] = useState<string>();
  const options = !saved.data
    ? []
    : [...detail.attendanceDays.map((day) => ({ key: attendanceKey(day), kind: "ATTENDANCE" as Kind, day, title: "" })), ...saved.data].sort((a, b) => b.day.localeCompare(a.day));
  const current = picked ?? (editable ? "" : (options[0]?.key ?? ""));
  const day = current.startsWith("ATTENDANCE:") ? current.slice(11) : null;
  const attendance = useLoad(day && `${detail.id} ${day}`, async (): Promise<Entry> => {
    const { marks } = await call(api.GET("/api/v1/school/classes/{id}/attendance", { params: { path: { id: detail.id }, query: { day: day! } } }));
    return {
      key: attendanceKey(day!),
      kind: "ATTENDANCE",
      day: day!,
      recordedBy: [...new Set(marks.map((mark) => mark.recordedBy))].join(", "),
      values: new Map(marks.map((mark) => [mark.studentId, mark.status])),
    };
  });

  const view = (entry?: Entry): ReactNode => {
    const refresh = (key: string) => {
      setPicked(key);
      saved.reload();
      attendance.reload();
      reload();
    };
    return (
      <>
        {entry?.recordedBy && <p className="muted">Dicatat oleh {entry.recordedBy}</p>}
        {editable ? (
          <EntryForm key={entry ? `${entry.key} ${entry.version} ${[...entry.values].join()}` : "new"} detail={detail} entry={entry} onSaved={refresh} />
        ) : !entry ? (
          <p className="muted">Belum ada catatan.</p>
        ) : entry.kind === "JOURNAL" ? (
          <p>{entry.note}</p>
        ) : (
          <EntryGrid roster={detail.roster} kind={entry.kind} values={entry.values} />
        )}
      </>
    );
  };

  return (
    <section className="card stack">
      <h2>Catatan kelas</h2>
      {options.length > 0 && (
        <div className="field">
          <label htmlFor={picker}>Pilih catatan</label>
          <select id={picker} className="input" value={current} onChange={(event) => setPicked(event.target.value)}>
            {editable && <option value="">Catatan baru</option>}
            {options.map((option) => (
              <option key={option.key} value={option.key}>
                {[mediumDate(`${option.day}T00:00:00`), kinds[option.kind], option.title].filter(Boolean).join(" · ")}
              </option>
            ))}
          </select>
        </div>
      )}
      {day ? <Ready state={attendance}>{view}</Ready> : <Ready state={saved}>{(entries) => view(entries.find((entry) => entry.key === current))}</Ready>}
    </section>
  );
}
