"use client";

import { SelectField, TextArea, TextField, text, useAction, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { PlusIcon, SendIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { loadSubjects, SemesterOptions, useToday } from "../../classwork/shell";
import { loadSources } from "../../classwork/source-document";
import { termOf, type Semester } from "../../classwork/term";
import { useNotify } from "../../notify";
import { api, call, type Schemas } from "./shared";

type Input = Schemas["AssignmentInput"];
type Source = Input["source"];
type MediaKind = Input["mediaKinds"][number];
type Target = Schemas["ColumnTarget"];
export type Share = { source: Source; id: string; kinds: MediaKind[]; /** The one that was open, because a material can have several of a kind. */ mediaId?: string };

const sources: { id: Source; label: string; create: string }[] = [
  { id: "EXAM", label: "portal.questionsExams", create: "/ujian" },
  { id: "LKPD", label: "portal.sourceLkpd", create: "/lkpd" },
  { id: "MATERIAL", label: "portal.learningMaterials", create: "/buat-media" },
];
const media: { id: MediaKind; label: string }[] = [
  { id: "reading", label: "portal.illustratedReading" },
  { id: "slides", label: "portal.slides" },
  { id: "song", label: "portal.learningSong" },
  { id: "visual", label: "portal.interactiveVisual" },
];
const reveals: { id: Input["reveal"]; label: string }[] = [
  { id: "SETELAH_KIRIM", label: "portal.afterTheStudentSubmits" },
  { id: "SETELAH_TENGGAT", label: "portal.afterTheDeadline" },
  { id: "SETELAH_APPROVE", label: "portal.afterTeacherApproval" },
  { id: "TIDAK", label: "portal.keepTheAnswerKeyHidden" },
];

type Props = { classroom: Schemas["Classroom"]; share?: Share; open: boolean; onOpen: (open: boolean) => void; onShared: (id: string) => void };

export function ShareForm({ classroom, share, open, onOpen, onShared }: Props) {
  const { t } = useI18n();
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (share) section.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [share]);
  return (
    <section ref={section} className="card no-print" aria-labelledby="portal-share">
      <div className="portal-head">
        <div>
          <h2 id="portal-share">{t("portal.shareToClass")}</h2>
          <p className="quiet">{t("portal.shareHelp")}</p>
        </div>
        <button type="button" className={open ? "btn" : "btn btn-primary"} aria-expanded={open} onClick={() => onOpen(!open)}>
          <PlusIcon size={18} aria-hidden />
          {t(open ? "portal.closeForm" : "portal.shareAssignmentOrMaterials")}
        </button>
      </div>
      {open && <Fields classroom={classroom} share={share} onCancel={() => onOpen(false)} onShared={onShared} />}
    </section>
  );
}

const Group = ({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) => (
  <div className={wide ? "field is-wide" : "field"} role="group" aria-label={label}>
    <span>{label}</span>
    {children}
  </div>
);

type PillsProps<T> = { items: { id: T; label: string; off?: boolean }[]; chosen: T[]; onPick: (id: T) => void };

function Pills<T extends string>({ items, chosen, onPick }: PillsProps<T>) {
  const { t } = useI18n();
  return (
    <div className="choice-pills">
      {items.map(({ id, label, off }) => (
        <button key={id} type="button" className="choice-pill" aria-pressed={chosen.includes(id)} disabled={off} onClick={() => onPick(id)}>
          {t(label)}
        </button>
      ))}
    </div>
  );
}

type FieldsProps = { classroom: Schemas["Classroom"]; share?: Share; onCancel: () => void; onShared: (id: string) => void };

function Fields({ classroom, share, onCancel, onShared }: FieldsProps) {
  const { t } = useI18n();
  const notify = useNotify();
  const errorText = useErrorText();
  const { run, busy, error } = useAction();
  // One form is one assignment. Sending it again after a lost answer cannot share it twice.
  const [id] = useState(() => crypto.randomUUID());
  const library = useLoad("share-sources", loadSources);
  const [source, setSource] = useState<Source>(share?.source ?? "EXAM");
  const [sourceId, setSourceId] = useState(share?.id ?? "");
  const [graded, setGraded] = useState(true);
  const [reveal, setReveal] = useState<Input["reveal"]>("SETELAH_APPROVE");
  const [kinds, setKinds] = useState(share?.kinds ?? []);
  const { semester } = termOf(useToday());
  const [column, setColumn] = useState<ColumnChoice>({ subjectId: "", semester, kind: "FORMATIF", existing: false, assessmentId: "" });

  const { label, create } = sources.find((item) => item.id === source)!;
  const items = library.data && { EXAM: library.data.exams, LKPD: library.data.worksheets.filter(({ status }) => status === "ready"), MATERIAL: library.data.materials }[source];
  const picked = items?.find((item) => item.id === sourceId);
  const made = source === "MATERIAL" ? library.data?.materials.find((item) => item.id === sourceId)?.media : undefined;
  const exam = source === "EXAM";
  const wanted = kinds.length > 0 ? kinds : (made?.slice(0, 1) as MediaKind[] | undefined);

  const pickSource = (next: Source) => {
    setSource(next);
    setSourceId("");
    setKinds([]);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const due = text(data, "due");
    const { existing, assessmentId, subjectId, ...rest } = column;
    const target: Target = {
      ...rest,
      subjectId,
      ...(existing ? { assessmentId } : { new: { title: text(data, "columnTitle"), objective: text(data, "objective"), maxScore: Number(data.get("maxScore")) } }),
    };
    const body: Input = {
      id,
      source,
      sourceId,
      mode: exam ? (graded ? "NILAI" : "LATIHAN") : "BACA",
      mediaKinds: source === "MATERIAL" ? (wanted ?? []) : [],
      ...(source === "MATERIAL" && share?.id === sourceId && share.mediaId && { mediaId: share.mediaId }),
      title: text(data, "title"),
      instructions: text(data, "instructions"),
      dueAt: due ? new Date(due).toISOString() : null,
      place: data.get("place") as Input["place"],
      allowLate: data.has("allowLate"),
      reveal: exam ? reveal : "TIDAK",
      maxAttempts: exam && !graded ? Number(data.get("maxAttempts")) : 1,
      ...(exam && graded && { column: target }),
    };
    void run(async () => {
      const created = await call(api.POST("/api/v1/classrooms/{id}/assignments", { params: { path: { id: classroom.id } }, body }));
      notify(t("portal.wasSharedToClassroom", { title: created.title }));
      onShared(created.id);
    });
  };

  return (
    <form className="share-grid" onSubmit={submit} aria-busy={busy}>
      <Group label={t("portal.contentType")} wide>
        <Pills items={sources} chosen={[source]} onPick={pickSource} />
      </Group>
      {items?.length === 0 ? (
        <Group label={t("portal.selectSource", { source: t(label) })}>
          <p className="quiet">
            {t("portal.noSources")} <Link href={create}>{t("portal.createNow")}</Link>
          </p>
        </Group>
      ) : (
        <SelectField
          label={t("portal.selectSource", { source: t(label) })}
          required
          disabled={!items}
          error={library.error && errorText(library.error)}
          value={picked ? sourceId : ""}
          onChange={(event) => {
            setSourceId(event.target.value);
            setKinds([]);
          }}
        >
          <option value="">{items ? t("portal.pickSource", { source: t(label) }) : t("portal.loadingList")}</option>
          {items?.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </SelectField>
      )}
      <Group label={t("portal.assignmentMode")}>
        {exam ? (
          <Pills
            items={[
              { id: "NILAI", label: "portal.gradedAddsToGradebook" },
              { id: "LATIHAN", label: "portal.independentPractice" },
            ]}
            chosen={[graded ? "NILAI" : "LATIHAN"]}
            onPick={(mode) => {
              setGraded(mode === "NILAI");
              setReveal(mode === "NILAI" ? "SETELAH_APPROVE" : "SETELAH_KIRIM");
            }}
          />
        ) : (
          <p className="quiet portal-mode">
            {t("portal.mode")} <strong>{t("portal.readAndComplete")}</strong> {t("portal.readModeHelp")}
          </p>
        )}
      </Group>
      {source === "MATERIAL" && (
        <Group label={t("portal.mediaToShow")} wide>
          <Pills
            // Once a material is chosen, only what was made from it can be shared.
            items={media.map((item) => ({ ...item, off: made && !made.includes(item.id) }))}
            chosen={wanted ?? []}
            onPick={(kind) => setKinds(wanted?.includes(kind) ? wanted.filter((item) => item !== kind) : [...(wanted ?? []), kind])}
          />
        </Group>
      )}
      <TextField
        key={picked?.id}
        label={t("portal.assignmentTitle")}
        name="title"
        required
        maxLength={120}
        placeholder={t("portal.titleShownOnTheStudentHomePage")}
        defaultValue={picked?.title.slice(0, 120)}
      />
      <TextField label={t("portal.deadlineOptional")} name="due" type="datetime-local" />
      <div className="is-wide">
        <TextArea label={t("portal.studentInstructionsOptional")} name="instructions" maxLength={500} placeholder={t("portal.instructionsExample")} />
      </div>
      <SelectField label={t("portal.whereToWork")} name="place">
        <option value="RUMAH">{t("portal.homeworkAtHome")}</option>
        <option value="KELAS">{t("portal.inClass")}</option>
      </SelectField>
      {exam && (
        <SelectField label={t("portal.showAnswerKeyAndExplanations")} value={reveal} onChange={(event) => setReveal(event.target.value as Input["reveal"])}>
          {reveals.map(({ id, label }) => (
            <option key={id} value={id}>
              {t(label)}
            </option>
          ))}
        </SelectField>
      )}
      {exam && !graded && <TextField label={t("portal.maximumAttempts110")} name="maxAttempts" type="number" min={1} max={10} required defaultValue={3} />}
      <label className="portal-check is-compact">
        <input type="checkbox" name="allowLate" />
        <span>{t("portal.allowSubmissionsAfterTheDeadline")}</span>
      </label>
      {exam && graded && <ColumnFields classroomId={classroom.id} choice={column} onChange={setColumn} />}
      {error && (
        <p className="field-error is-wide" role="alert">
          {errorText(error)}
        </p>
      )}
      <div className="button-row is-wide">
        <button className="btn btn-primary" disabled={busy}>
          <SendIcon size={17} aria-hidden />
          {t(busy ? "portal.sharing" : "portal.shareAndPublish")}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={onCancel}>
          {t("portal.cancel")}
        </button>
      </div>
    </form>
  );
}

type ColumnChoice = { subjectId: string; semester: Semester; kind: Target["kind"]; existing: boolean; assessmentId: string };
type ColumnProps = { classroomId: string; choice: ColumnChoice; onChange: (choice: ColumnChoice) => void };

/** Where approved scores go: a new column of the gradebook, or one that is already there. */
function ColumnFields({ classroomId, choice, onChange }: ColumnProps) {
  const { t } = useI18n();
  const subjects = useLoad("subjects", loadSubjects);
  const subjectId = choice.subjectId || (subjects.data?.[0]?.id ?? "");
  const { semester, kind, existing, assessmentId } = choice;
  const change = (next: Partial<ColumnChoice>) => onChange({ ...choice, subjectId, assessmentId: "", ...next });
  // The first subject is the proposal, and it has to be part of what gets sent.
  useEffect(() => {
    if (!choice.subjectId && subjectId) onChange({ ...choice, subjectId });
  }, [choice, subjectId, onChange]);
  const book = useLoad(existing && subjectId ? `${subjectId}/${semester}` : null, () =>
    call(api.GET("/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}", { params: { path: { id: classroomId, semester, subjectId } } })),
  );
  const columns = book.data?.assessments.filter((item) => item.kind === kind);
  return (
    <fieldset className="column-box">
      <div>
        <strong>{t("portal.gradebookColumnMapping")}</strong>
        <p className="quiet">{t("portal.columnHelp")}</p>
      </div>
      <div className="share-grid">
        {subjects.data?.length === 0 ? (
          <Group label={t("portal.subject")}>
            <p className="quiet">{t("portal.noSubjects")}</p>
          </Group>
        ) : (
          <SelectField label={t("portal.subject")} required value={subjectId} onChange={(event) => change({ subjectId: event.target.value })}>
            {subjects.data?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </SelectField>
        )}
        <SelectField label={t("portal.semester")} value={semester} onChange={(event) => change({ semester: Number(event.target.value) as Semester })}>
          <SemesterOptions />
        </SelectField>
        <SelectField label={t("portal.gradeColumnType")} value={kind} onChange={(event) => change({ kind: event.target.value as Target["kind"] })}>
          {["FORMATIF", "TUGAS_LKPD", "SUMATIF_LM"].map((name) => (
            <option key={name} value={name}>
              {t(`kind.${name}`)}
            </option>
          ))}
        </SelectField>
        <Group label={t("portal.targetColumn")}>
          <Pills
            items={[
              { id: "new", label: "portal.createNewColumn" },
              { id: "existing", label: "portal.selectExistingColumn" },
            ]}
            chosen={[existing ? "existing" : "new"]}
            onPick={(id) => change({ existing: id === "existing" })}
          />
        </Group>
        {!existing ? (
          <>
            <TextField label={t("portal.maximumScore")} name="maxScore" type="number" min={1} max={1000} required defaultValue={100} />
            <TextField label={t("portal.columnNameOptional")} name="columnTitle" maxLength={120} placeholder={t("portal.usesTheAssignmentTitleByDefault")} />
            <div className="is-wide">
              <TextField
                label={`${t("portal.learningObjectiveTopic")} ${t(kind === "SUMATIF_LM" ? "portal.requiredForSumatifLm" : "portal.optional")}`}
                name="objective"
                maxLength={200}
                required={kind === "SUMATIF_LM"}
                placeholder={t("portal.objectiveExample")}
              />
            </div>
          </>
        ) : (
          <div className="is-wide">
            {columns?.length === 0 ? (
              <Group label={t("portal.selectAGradebookColumn")}>
                <p className="quiet">{t("portal.noMatchingColumns", { kind: t(`kind.${kind}`) })}</p>
              </Group>
            ) : (
              <SelectField
                label={t("portal.selectAGradebookColumn")}
                required
                disabled={!columns}
                value={assessmentId}
                onChange={(event) => change({ assessmentId: event.target.value })}
              >
                <option value="">{t(columns ? "portal.selectGradeColumn" : "portal.loadingGradeColumns")}</option>
                {columns?.map(({ id, title, maxScore }) => (
                  <option key={id} value={id}>
                    {t("portal.columnOption", { title, max: maxScore })}
                  </option>
                ))}
              </SelectField>
            )}
          </div>
        )}
      </div>
    </fieldset>
  );
}
