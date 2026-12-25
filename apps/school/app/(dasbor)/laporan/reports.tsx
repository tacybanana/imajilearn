"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Confirm, ErrorNotice, Form, Notice, Ready, TextArea, TextField, download, mediumDate, text, useAction, useLoad } from "@imajilearn/ui";
import { schoolYear } from "@imajilearn/ui/official";
import { Filter, LiveBadge } from "@imajilearn/ui/review";
import { ArrowClockwiseIcon, FilePlusIcon, FileTextIcon, FloppyDiskIcon, LockSimpleIcon, PencilSimpleLineIcon, TableIcon, XIcon } from "@phosphor-icons/react";
import { useId, useState } from "react";
import { useSchool } from "../school-frame";
import { ReportDocument } from "./report-document";

type Report = Schemas["Report"];
type Detail = Schemas["ReportDetail"];
type Term = Pick<Report, "academicYear" | "semester">;

const semesters = [
  [1, "Semester 1"],
  [2, "Semester 2"],
] as const;
const tables = [
  ["summary", "Ringkasan"],
  ["teachers", "Kesiapan per guru"],
  ["classes", "Agregat kelas"],
  ["submissions", "Pengajuan"],
  ["notes", "Supervisi"],
] as const;
const titleLimit = 200;
const noteLimit = 4000;

/** The year of the school first, then five before it. */
const yearOptions = (current: number) => Array.from({ length: 6 }, (_, i) => [current + 1 - i, schoolYear(current + 1 - i)] as const);

function Status({ locked }: { locked: boolean }) {
  const StatusIcon = locked ? LockSimpleIcon : PencilSimpleLineIcon;
  return (
    <span className={`badge${locked ? " badge-success" : ""}`}>
      <StatusIcon size={14} aria-hidden /> {locked ? "Terkunci" : "Draf"}
    </span>
  );
}

function Downloads({ id }: { id: string }) {
  const [table, setTable] = useState<string>(tables[0][0]);
  const { busy, error, run } = useAction();
  const path = `/api/v1/school/reports/${id}/export`;
  return (
    <div className="stack">
      <div className="review-toolbar">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => download(path))}>
          <TableIcon size={17} aria-hidden /> Unduh .xlsx
        </button>
        <Filter label="Tabel CSV" value={table} onChange={setTable} options={[...tables]} />
        <button type="button" className="btn" disabled={busy} onClick={() => run(() => download(`${path}?table=${table}`))}>
          <FileTextIcon size={17} aria-hidden /> Unduh CSV
        </button>
      </div>
      <ErrorNotice error={error} />
    </div>
  );
}

function Paper({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend className="label">Ukuran kertas</legend>
      <div className="segment">
        {["A4", "F4"].map((size) => (
          <label key={size}>
            <input type="radio" name={name} checked={value === size.toLowerCase()} onChange={() => onChange(size.toLowerCase())} />
            <span>{size}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Mounted again for every saved version, so the fields always start from the saved text. */
function ReportView({ report, admin, onChanged }: { report: Detail; admin: boolean; onChanged: () => void }) {
  const [title, setTitle] = useState(report.title);
  const [note, setNote] = useState(report.note);
  const [paper, setPaper] = useState("a4");
  const [asking, setAsking] = useState(false);
  const { busy, error, run, clear } = useAction();
  const params = { path: { id: report.id } };
  // Locking sends the text on screen as well, so an edit that was not saved is not lost for good.
  const body = { title: title.trim(), note: note.trim(), version: report.version };
  return (
    <>
      <section className="card stack no-print" aria-label="Laporan terpilih">
        <div className="review-head">
          <h2>{report.title}</h2>
          <span role="status">
            <Status locked={Boolean(report.lockedAt)} />
          </span>
        </div>
        {report.lockedAt ? (
          <Downloads id={report.id} />
        ) : (
          <form
            className="form"
            onSubmit={(event) => {
              event.preventDefault();
              const lock = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "lock";
              clear();
              if (lock) setAsking(true);
              else void run(() => call(api.PUT("/api/v1/school/reports/{id}", { params, body }))).then((ok) => ok && onChanged());
            }}
          >
            <TextField label="Judul" required maxLength={titleLimit} value={title} onChange={(event) => setTitle(event.target.value)} error={error?.fields.title} />
            <TextArea label="Catatan metodologi (opsional)" rows={3} maxLength={noteLimit} value={note} onChange={(event) => setNote(event.target.value)} />
            {error?.status === 409 ? (
              <Notice
                tone="danger"
                action={
                  <button type="button" className="btn btn-small" onClick={onChanged}>
                    <ArrowClockwiseIcon size={16} aria-hidden /> Muat ulang
                  </button>
                }
              >
                {error.message}
              </Notice>
            ) : (
              <ErrorNotice error={error} />
            )}
            <div className="row">
              <button className="btn" disabled={busy || (title === report.title && note === report.note)}>
                <FloppyDiskIcon size={17} aria-hidden /> Simpan draf
              </button>
              {admin && (
                <button className="btn btn-primary" value="lock" disabled={busy}>
                  <LockSimpleIcon size={17} aria-hidden /> Kunci laporan
                </button>
              )}
            </div>
          </form>
        )}
        <Paper value={paper} onChange={setPaper} />
      </section>
      <ReportDocument report={{ ...report, title, note }} paper={paper} />
      {asking && (
        <Confirm
          title="Kunci laporan ini?"
          body={<p>Angka, judul, dan catatan metodologi tidak dapat diubah lagi.</p>}
          action="Kunci laporan"
          pending="Mengunci…"
          onConfirm={async () => {
            await call(api.POST("/api/v1/school/reports/{id}/lock", { params, body }));
            onChanged();
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}

function Selected({ id, admin, onChanged }: { id: string; admin: boolean; onChanged: () => void }) {
  const state = useLoad(id, () => call(api.GET("/api/v1/school/reports/{id}", { params: { path: { id } } })));
  return (
    <Ready state={state}>
      {(report) => (
        <ReportView
          key={`${report.version}:${report.lockedAt}`}
          report={report}
          admin={admin}
          onChanged={() => {
            state.reload();
            onChanged();
          }}
        />
      )}
    </Ready>
  );
}

const usualTitle = ({ academicYear, semester }: Term) => `Laporan semester ${semester} ${schoolYear(academicYear)}`;

function CreateReport({ year, start, onCreated, onClose }: { year: number; start: Term; onCreated: (report: Report) => void; onClose: () => void }) {
  const [id] = useState(() => crypto.randomUUID());
  const [term, setTerm] = useState(start);
  // Undefined follows the chosen term until someone types a title.
  const [title, setTitle] = useState<string>();
  const submit = async (data: FormData) =>
    onCreated(await call(api.POST("/api/v1/school/reports", { body: { id, ...term, title: (title ?? usualTitle(term)).trim(), note: text(data, "note") } })));
  return (
    <Form className="form review-form" onSubmit={submit}>
      {({ busy, field }) => (
        <>
          <h2 className="heading">
            <FilePlusIcon size={18} aria-hidden /> Laporan baru
          </h2>
          <div className="columns">
            <Filter label="Tahun ajaran" value={term.academicYear} onChange={(value) => setTerm({ ...term, academicYear: Number(value) })} options={yearOptions(year)} />
            <Filter label="Semester" value={term.semester} onChange={(value) => setTerm({ ...term, semester: value === "1" ? 1 : 2 })} options={[...semesters]} />
            <div className="review-wide">
              <TextField
                label="Judul"
                required
                maxLength={titleLimit}
                value={title ?? usualTitle(term)}
                onChange={(event) => setTitle(event.target.value)}
                error={field("title")}
              />
            </div>
            <div className="review-wide">
              <TextArea label="Catatan metodologi (opsional)" name="note" rows={3} maxLength={noteLimit} />
            </div>
          </div>
          <div className="row">
            <button className="btn btn-primary" disabled={busy}>
              <FloppyDiskIcon size={17} aria-hidden /> Buat draf
            </button>
            <button type="button" className="btn" disabled={busy} onClick={onClose}>
              <XIcon size={17} aria-hidden /> Batal
            </button>
          </div>
        </>
      )}
    </Form>
  );
}

export function Reports() {
  const { school } = useSchool();
  const state = useLoad("reports", () => call(api.GET("/api/v1/school/reports")));
  const [year, setYear] = useState(school.academicYear);
  const [semester, setSemester] = useState("");
  const [selected, setSelected] = useState("");
  const [creating, setCreating] = useState(false);
  const grace = school.plan.phase === "grace";
  return (
    <Ready state={state}>
      {({ items }) => {
        const shown = items.filter((item) => item.academicYear === year && (!semester || item.semester === Number(semester)));
        const current = shown.find((item) => item.id === selected) ?? shown[0];
        return (
          <div className="stack">
            <p className="no-print">
              <LiveBadge>{grace ? "Masa cadangan · unduh laporan terkunci" : undefined}</LiveBadge>
            </p>
            <section className="card stack no-print" aria-label="Daftar laporan">
              <div className="review-toolbar">
                <Filter label="Tahun ajaran" value={year} onChange={(value) => setYear(Number(value))} options={yearOptions(school.academicYear)} />
                <Filter label="Semester" value={semester} onChange={setSemester} options={[["", "Semua semester"], ...semesters]} />
                {!grace && !creating && (
                  <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
                    <FilePlusIcon size={17} aria-hidden /> Buat laporan
                  </button>
                )}
              </div>
              {shown.length === 0 ? (
                <p className="state">Belum ada laporan pada periode ini.</p>
              ) : (
                <ul className="review-picks" aria-label="Pilih laporan">
                  {shown.map((item) => {
                    const ItemIcon = item.lockedAt ? LockSimpleIcon : PencilSimpleLineIcon;
                    return (
                      <li key={item.id}>
                        <button type="button" aria-pressed={item === current} onClick={() => setSelected(item.id)}>
                          <ItemIcon size={20} aria-hidden />
                          <span>
                            <strong>{item.title}</strong>
                            <small>
                              {item.lockedAt ? "Terkunci" : "Draf"}, semester {item.semester}, {mediumDate(item.lockedAt ?? item.createdAt)}
                            </small>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {creating && (
                <CreateReport
                  year={school.academicYear}
                  start={{ academicYear: year, semester: semester ? (Number(semester) as 1 | 2) : school.semester }}
                  onClose={() => setCreating(false)}
                  onCreated={(report) => {
                    setCreating(false);
                    setYear(report.academicYear);
                    if (semester) setSemester(String(report.semester));
                    setSelected(report.id);
                    state.reload();
                  }}
                />
              )}
            </section>
            {current && <Selected key={current.id} id={current.id} admin={school.role === "ADMIN"} onChanged={state.reload} />}
          </div>
        );
      }}
    </Ready>
  );
}
