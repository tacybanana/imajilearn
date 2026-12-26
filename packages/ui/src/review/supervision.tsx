"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import {
  ArrowCounterClockwiseIcon,
  CheckCircleIcon,
  EyeIcon,
  FilesIcon,
  LockSimpleIcon,
  NotebookIcon,
  PaperPlaneTiltIcon,
  ShareNetworkIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Confirm, Form, SelectField, TextArea, text } from "../controls";
import { mediumDate } from "../format";
import { useAction, useLoad } from "../hooks";
import { schoolYear } from "../official/calendar";
import { ErrorNotice, Ready } from "../states";
import { CopyViewer } from "./copy-viewer";
import { Filter, LiveBadge, Pairs, PrintHeading, TabSet, TableFrame, focusLabel, scopeText, workKinds, type TabItem } from "./parts";

type School = Schemas["School"];
type Note = Schemas["SupervisionNote"];
type Submission = Schemas["SchoolSubmission"];

const noteStatus: Record<Note["status"], { label: string; icon: Icon; tone: string }> = {
  DRAFT: { label: "Draf, hanya kepala sekolah", icon: LockSimpleIcon, tone: "" },
  SHARED: { label: "Dibagikan", icon: ShareNetworkIcon, tone: "badge-warning" },
  ACKNOWLEDGED: { label: "Sudah dibaca guru", icon: CheckCircleIcon, tone: "badge-success" },
};

function NoteItem({ note, role, onChanged }: { note: Note; role: School["role"]; onChanged: () => void }) {
  const { busy, error, run } = useAction();
  const { label, icon: StatusIcon, tone } = noteStatus[note.status];
  const params = { path: { id: note.id } };
  // Loaded again after a failure too, because the note may have changed elsewhere.
  const change = (action: () => Promise<unknown>) => run(action).then(onChanged);
  return (
    <li className={note.status === "DRAFT" ? "no-print" : undefined}>
      <div className="review-head">
        <h3>
          {note.teacher}
          <small>
            {focusLabel[note.focus]} · {mediumDate(note.sharedAt ?? note.createdAt)}
          </small>
        </h3>
        <span role="status">
          <span className={`badge ${tone}`}>
            <StatusIcon size={14} aria-hidden /> {label}
          </span>
        </span>
      </div>
      <Pairs
        items={[
          ["Perangkat", note.submission],
          ["Temuan", note.findings],
          ["Tindak lanjut", note.followUp],
          ["Tanggapan guru", note.reply],
        ]}
      />
      <ErrorNotice error={error} />
      {role === "ADMIN" && note.status === "DRAFT" && (
        <div className="row">
          <button type="button" className="btn" disabled={busy} onClick={() => change(() => call(api.POST("/api/v1/school/notes/{id}/share", { params })))}>
            <ShareNetworkIcon size={16} aria-hidden /> Bagikan ke guru
          </button>
          <span className="field-hint">Setelah dibagikan, isi catatan terkunci.</span>
        </div>
      )}
      {role === "TEACHER" && note.status === "SHARED" && (
        <form
          className="stack no-print"
          onSubmit={(event) => {
            event.preventDefault();
            const reply = text(new FormData(event.currentTarget), "reply");
            void change(() => call(api.POST("/api/v1/school/notes/{id}/acknowledgement", { params, body: { reply } })));
          }}
        >
          <TextArea label="Tanggapan (opsional)" name="reply" rows={2} maxLength={2000} />
          <div>
            <button className="btn btn-primary" disabled={busy}>
              <PaperPlaneTiltIcon size={16} aria-hidden /> Tandai sudah dibaca
            </button>
          </div>
        </form>
      )}
    </li>
  );
}

function NoteForm({ onSaved }: { onSaved: () => void }) {
  const teachers = useLoad("teachers", () => call(api.GET("/api/v1/school/members")).then(({ items }) => items.filter((member) => member.role === "TEACHER")));
  const submissions = useLoad("submissions", () => call(api.GET("/api/v1/school/submissions")));
  const [chosen, setChosen] = useState("");
  // One ID per form, so a retry after a lost answer does not write the note twice.
  const [id, setId] = useState(() => crypto.randomUUID());
  const submit = async (data: FormData) => {
    const submissionId = text(data, "submissionId");
    const body = {
      id,
      teacherId: text(data, "teacherId"),
      ...(submissionId && { submissionId }),
      focus: text(data, "focus") as Note["focus"],
      findings: text(data, "findings"),
      followUp: text(data, "followUp"),
    };
    await call(api.POST("/api/v1/school/notes", { body }));
    setId(crypto.randomUUID());
    onSaved();
  };
  return (
    <Ready state={teachers}>
      {(items) => {
        if (items.length === 0) return <p className="state">Belum ada guru aktif di sekolah ini.</p>;
        const teacherId = items.some((teacher) => teacher.id === chosen) ? chosen : items[0]!.id;
        const theirs = submissions.data?.items.filter((item) => item.teacherId === teacherId && !item.withdrawnAt) ?? [];
        return (
          <Form key={id} className="form review-form no-print" onSubmit={submit}>
            {({ busy, field }) => (
              <>
                <h2>Catatan baru</h2>
                <div className="columns">
                  <SelectField label="Guru" name="teacherId" value={teacherId} onChange={(event) => setChosen(event.target.value)} error={field("teacherId")}>
                    {items.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField label="Fokus" name="focus">
                    {Object.entries(focusLabel).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </SelectField>
                  {theirs.length > 0 && (
                    <SelectField key={teacherId} label="Perangkat yang dibahas (opsional)" name="submissionId" error={field("submissionId")}>
                      <option value="">Tidak ada</option>
                      {theirs.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </SelectField>
                  )}
                  <div className="review-wide">
                    <TextArea label="Temuan" name="findings" rows={3} maxLength={4000} required error={field("findings")} />
                  </div>
                  <div className="review-wide">
                    <TextArea label="Tindak lanjut (opsional)" name="followUp" rows={3} maxLength={2000} />
                  </div>
                </div>
                <button className="btn btn-primary" disabled={busy}>
                  <NotebookIcon size={17} aria-hidden /> Simpan draf
                </button>
              </>
            )}
          </Form>
        );
      }}
    </Ready>
  );
}

function Notes({ role }: { role: School["role"] }) {
  const state = useLoad("notes", () => call(api.GET("/api/v1/school/notes")));
  const [status, setStatus] = useState("");
  const options = Object.entries(noteStatus).filter(([id]) => role === "ADMIN" || id !== "DRAFT");
  return (
    <Ready state={state}>
      {({ items }) => {
        const shown = items.filter((note) => !status || note.status === status);
        return (
          <>
            <div className="review-toolbar no-print">
              <Filter label="Status" value={status} onChange={setStatus} options={[["", "Semua status"], ...options.map(([id, { label }]) => [id, label] as const)]} />
            </div>
            {shown.length > 0 ? (
              <ul className="review-list">
                {shown.map((note) => (
                  <NoteItem key={`${note.id}:${note.status}`} note={note} role={role} onChanged={state.reload} />
                ))}
              </ul>
            ) : (
              <p className="state">{status ? "Belum ada catatan pada pilihan ini." : "Belum ada catatan supervisi."}</p>
            )}
            {role === "ADMIN" && (
              <NoteForm
                onSaved={() => {
                  setStatus("");
                  state.reload();
                }}
              />
            )}
          </>
        );
      }}
    </Ready>
  );
}

function SubmissionStatus({ withdrawn }: { withdrawn: boolean }) {
  return withdrawn ? (
    <span className="badge">
      <ArrowCounterClockwiseIcon size={14} aria-hidden /> Ditarik
    </span>
  ) : (
    <span className="badge badge-accent">
      <PaperPlaneTiltIcon size={14} aria-hidden /> Diajukan
    </span>
  );
}

function SubmissionDetail({ item, mine, onBack, onChanged }: { item: Submission; mine: boolean; onBack: () => void; onChanged: () => void }) {
  const params = { path: { id: item.id } };
  const state = useLoad(item.id, () => call(api.GET("/api/v1/school/submissions/{id}", { params })));
  const [asking, setAsking] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const { withdrawnAt } = state.data ?? item;
  return (
    <article className="stack">
      <div className="row row-between no-print">
        <button type="button" className="btn" onClick={onBack}>
          <FilesIcon size={16} aria-hidden /> Kembali ke daftar
        </button>
        {mine && !withdrawnAt && (
          <button type="button" className="btn btn-danger" onClick={() => setAsking(true)}>
            <ArrowCounterClockwiseIcon size={16} aria-hidden /> Tarik Pengajuan
          </button>
        )}
      </div>
      <div className="review-head">
        <h2 ref={heading} tabIndex={-1}>
          {item.title}
        </h2>
        <span role="status">
          <SubmissionStatus withdrawn={Boolean(withdrawnAt)} />
        </span>
      </div>
      <Pairs
        items={[
          ["Guru", item.teacher],
          ["Mapel dan kelas", scopeText(item) || "Tidak dicantumkan"],
          ["Diajukan", mediumDate(item.submittedAt)],
          ["Ditarik", withdrawnAt && mediumDate(withdrawnAt)],
        ]}
      />
      <Ready state={state}>{({ content, files }) => <CopyViewer copy={content} files={{ path: `/api/v1/school/submissions/${item.id}/files`, names: files }} />}</Ready>
      {asking && (
        <Confirm
          title="Tarik pengajuan ini?"
          body={<p>Admin dan operator tidak dapat lagi membukanya. Untuk membagikannya kembali, perangkat harus diajukan ulang.</p>}
          action="Tarik Pengajuan"
          pending="Menarik…"
          danger
          onConfirm={async () => {
            await call(api.DELETE("/api/v1/school/submissions/{id}", { params }));
            state.reload();
            onChanged();
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </article>
  );
}

function Submissions({ school }: { school: School }) {
  const state = useLoad("submissions", () => call(api.GET("/api/v1/school/submissions")));
  const [kind, setKind] = useState("");
  const [opened, setOpened] = useState<Submission>();
  // Focus goes back to the row that was open, unless the list was filtered since.
  const [last, setLast] = useState("");
  if (opened)
    return (
      <SubmissionDetail
        item={opened}
        mine={opened.teacherId === school.membershipId}
        onChanged={state.reload}
        onBack={() => {
          setLast(opened.id);
          setOpened(undefined);
        }}
      />
    );
  return (
    <Ready state={state}>
      {({ items }) => {
        const shown = items.filter((item) => item.academicYear === school.academicYear && item.semester === school.semester && (!kind || item.kind === kind));
        return (
          <>
            <div className="review-toolbar no-print">
              <Filter
                label="Jenis"
                value={kind}
                onChange={(next) => {
                  setKind(next);
                  setLast("");
                }}
                options={[["", "Semua jenis"], ...Object.entries(workKinds)]}
              />
            </div>
            {shown.length === 0 ? (
              <p className="state">{kind ? "Belum ada pengajuan pada pilihan ini." : "Belum ada perangkat yang diajukan pada semester ini."}</p>
            ) : (
              <TableFrame label="Perangkat yang diajukan guru">
                <thead>
                  <tr>
                    <th scope="col">Perangkat</th>
                    <th scope="col">Guru</th>
                    <th scope="col">Mapel dan kelas</th>
                    <th scope="col">Diajukan</th>
                    <th scope="col">Status</th>
                    <th scope="col">Isi</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((item) => (
                    <tr key={item.id} className="review-row" onClick={() => setOpened(item)}>
                      <th scope="row">
                        {item.title}
                        <small>{workKinds[item.kind]}</small>
                      </th>
                      <td>{item.teacher}</td>
                      <td>{scopeText(item) || "Tidak dicantumkan"}</td>
                      <td>{mediumDate(item.submittedAt)}</td>
                      <td>
                        <SubmissionStatus withdrawn={Boolean(item.withdrawnAt)} />
                      </td>
                      {/* A click on the row is a shortcut. This button serves the keyboard and screen readers. */}
                      <td>
                        <button type="button" className="btn btn-small" autoFocus={item.id === last} aria-label={`Buka ${item.title}`}>
                          <EyeIcon size={16} aria-hidden /> Buka
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableFrame>
            )}
          </>
        );
      }}
    </Ready>
  );
}

const tabs: TabItem<"notes" | "submissions">[] = [
  { id: "notes", label: "Catatan supervisi", icon: NotebookIcon },
  { id: "submissions", label: "Perangkat diajukan", icon: FilesIcon },
];

/** Notes and submitted work. The API decides what each role gets: teachers only read what concerns them. */
export function Supervision({ school, letterhead }: { school: School; letterhead?: ReactNode }) {
  const [tab, setTab] = useState(tabs[0]!.id);
  return (
    <div className="stack">
      <p className="no-print">
        <LiveBadge />
      </p>
      <section className="card review-sheet" aria-label="Supervisi guru">
        <PrintHeading
          school={letterhead ?? school.name}
          title={tabs.find(({ id }) => id === tab)!.label}
          detail={`Semester ${school.semester}, tahun ajaran ${schoolYear(school.academicYear)}`}
        />
        <TabSet label="Supervisi guru" tabs={tabs} value={tab} onChange={setTab}>
          {tab === "notes" ? <Notes role={school.role} /> : <Submissions school={school} />}
        </TabSet>
      </section>
    </div>
  );
}
