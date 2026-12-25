"use client";

import { api, ApiError, call, type Schemas } from "@imajilearn/api-client";
import { dayText, Dialog, Dismiss, ErrorNotice, SelectField, TextField, useAccount, useAction, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { clock } from "@imajilearn/ui/official";
import { ChevronDownIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useNotify } from "../notify";
import { Skeleton } from "../skeleton";
import { allPresent, MarkDifference, MarkList, marksBody, marksOf, useMarkText, type Marks } from "./marks";
import { LessonLinks } from "./source-document";
import { classYear, loadClassrooms, Problem, useToday } from "./shell";
import { draftOf, LogDifference, LogFields, logBody, reasonMissing, type LogDraft } from "./teaching-log";

type Session = Schemas["Session"];
type Slot = Schemas["Slot"];
/** The part of a lesson that the timetable, the home page and the journal all know. */
export type Lesson = Pick<Slot, "id" | "subject" | "className" | "weekday" | "start" | "end">;

const longDay = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;
const readSession = (id: string, day: string) => call(api.GET("/api/v1/schedule/slots/{id}/sessions/{day}", { params: { path: { id, day } } }));

/** "Mulai kelas": attendance and the teaching journal of one lesson on one day. */
export function SessionSheet({ lesson, day: startDay, onClose, onChanged }: { lesson: Lesson; day: string; onClose: () => void; onChanged: () => void }) {
  const { t, lang } = useI18n();
  const today = useToday();
  const [day, setDay] = useState(startDay);
  const [journalOnly, setJournalOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const state = useLoad(`${lesson.id}|${day}`, () => readSession(lesson.id, day));
  const session = state.data;
  return (
    <div className="classwork is-overlay">
      <Dialog
        title={lesson.subject}
        wide
        className="session-dialog"
        locked={busy}
        onClose={onClose}
        intro={
          <>
            <p className="session-meta">
              <span>
                {t("class.class")} {lesson.className}
              </span>
              <span>
                {t(`weekday.${lesson.weekday}`)} · {clock(lesson.start)}–{clock(lesson.end)}
              </span>
            </p>
            <div className="session-date">
              <TextField label={t("class.date")} type="date" max={today} value={day} disabled={busy} onChange={(event) => event.target.value && setDay(event.target.value)} />
              <span className="session-day">{dayText(day, lang, longDay)}</span>
            </div>
          </>
        }
      >
        <div className="session">
          {!session ? (
            state.error ? (
              <Problem error={state.error} retry={state.reload} />
            ) : (
              <Skeleton label={t("class.loadingClassSession")} />
            )
          ) : session.classroom || journalOnly ? (
            <SessionForm
              key={`${day}|${session.slot.version}`}
              session={session}
              onBusy={setBusy}
              onSaved={(form) => {
                onChanged();
                form.closest("dialog")?.close();
              }}
            />
          ) : (
            <LinkClass
              slot={session.slot}
              onSkip={() => setJournalOnly(true)}
              onLinked={() => {
                state.reload();
                onChanged();
              }}
            />
          )}
        </div>
      </Dialog>
    </div>
  );
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function LinkClass({ slot, onSkip, onLinked }: { slot: Slot; onSkip: () => void; onLinked: () => void }) {
  const { t } = useI18n();
  const { run, busy, error } = useAction();
  const { academicYear } = slot;
  const list = useLoad("classrooms", loadClassrooms);
  const choices = list.data?.filter((item) => item.academicYear === academicYear) ?? [];
  const [picked, setPicked] = useState<string>();
  const classroomId = picked ?? (choices.find((item) => sameName(item.name, slot.className)) ?? choices[0])?.id;
  const link = () =>
    run(async () => {
      const { subjectId, className, weekday, start, end, version } = slot;
      await call(
        api.PUT("/api/v1/schedule/slots/{id}", {
          params: { path: { id: slot.id } },
          body: { subjectId, className, weekday, start, end, version, classroomId: classroomId ?? null },
        }),
      );
      onLinked();
    });
  return (
    <section className="link-class" aria-label={t("class.linkAClass")}>
      <UsersIcon size={26} aria-hidden />
      <h3>{t("class.linkAStudentRoster")}</h3>
      <p>{t("class.thisScheduleEntryHasNoLinkedClass")}</p>
      {list.loading ? (
        <Skeleton label={t("class.loadingClasses")} />
      ) : list.error ? (
        <ErrorNotice error={list.error} />
      ) : choices.length > 0 ? (
        <SelectField label={t("class.class")} value={classroomId} onChange={(event) => setPicked(event.target.value)}>
          {choices.map((item) => (
            <option key={item.id} value={item.id}>
              {t("class.class")} {item.name} ({classYear(item)})
            </option>
          ))}
        </SelectField>
      ) : (
        <p className="info-note">
          {t("class.noClassesYet")} {t("class.forTheSchoolYear", { start: academicYear, end: academicYear + 1 })}.{" "}
          <Link href="/kelas">{t("class.createAClassInClassesGrades")}</Link>.
        </p>
      )}
      <ErrorNotice error={error} />
      <div className="session-actions">
        <button type="button" className="btn" disabled={busy} onClick={onSkip}>
          {t("class.recordAJournalEntryOnly")}
        </button>
        <button type="button" className="btn btn-primary" disabled={busy || !classroomId} onClick={link}>
          {t(busy ? "class.linking" : "class.linkAndContinue")}
        </button>
      </div>
    </section>
  );
}

/** Everything typed into the sheet, with the versions it started from. */
type Draft = { log: LogDraft; marks: Marks; marksTouched: boolean; logVersion: number; sheetVersion: number };

const startOf = ({ log, sheet }: Session): Draft => ({
  log: draftOf(log),
  marks: marksOf(sheet?.students ?? [], sheet?.marks ?? []),
  marksTouched: false,
  logVersion: log?.version ?? 0,
  sheetVersion: sheet?.version ?? 0,
});

function restore(key: string, start: Draft): Draft | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Draft | null;
    return saved ? { ...start, ...saved, log: { ...start.log, ...saved.log }, marks: { ...start.marks, ...saved.marks } } : undefined;
  } catch {
    return undefined;
  }
}

function keep(key: string, draft?: Draft) {
  try {
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
  } catch {
    // Storage is full or switched off. The entry on screen is still there to save.
  }
}

function SessionForm({ session, onBusy, onSaved }: { session: Session; onBusy: (busy: boolean) => void; onSaved: (from: HTMLElement) => void }) {
  const { t } = useI18n();
  const { me } = useAccount();
  const notify = useNotify();
  const { run, busy, error } = useAction();
  const { slot, day, classroom } = session;
  const students = session.sheet?.students ?? [];
  const storageKey = `imajilearn-session:${me.id}:${slot.id}:${day}`;
  const [restored, setRestored] = useState(() => restore(storageKey, startOf(session)));
  const [draft, setDraft] = useState<Draft>(() => restored ?? startOf(session));
  const [dirty, setDirty] = useState(Boolean(restored));
  const [newer, setNewer] = useState<Session>();
  useEffect(() => {
    if (dirty) keep(storageKey, draft);
  }, [storageKey, dirty, draft]);

  const change = (patch: Partial<Draft>) => {
    setDraft({ ...draft, ...patch });
    setDirty(true);
  };
  const mark = (marks: Marks) => change({ marks, marksTouched: true });
  const incomplete = reasonMissing(draft.log);
  const sheetSaved = (session.sheet?.version ?? 0) > 0;

  const save = (next: Draft, from: HTMLElement) => {
    onBusy(true);
    void run(async () => {
      setNewer(undefined);
      // Attendance goes along the first time, and later only when someone touched it.
      const sendMarks = students.length > 0 && (next.marksTouched || next.sheetVersion === 0);
      try {
        await call(
          api.PUT("/api/v1/schedule/slots/{id}/sessions/{day}", {
            params: { path: { id: slot.id, day } },
            body: { log: logBody(next.log, next.logVersion), ...(sendMarks && { attendance: { version: next.sheetVersion, marks: marksBody(students, next.marks) } }) },
          }),
        );
      } catch (caught) {
        if (!(caught instanceof ApiError) || caught.code !== "VERSION_CONFLICT") throw caught;
        return setNewer(await readSession(slot.id, day));
      }
      setDirty(false);
      keep(storageKey);
      notify(t("class.classNotesSaved"));
      onSaved(from);
    }).finally(() => onBusy(false));
  };

  const takeSaved = (saved: Session) => {
    const latest = startOf(saved);
    const logChanged = latest.logVersion !== draft.logVersion;
    const sheetChanged = latest.sheetVersion !== draft.sheetVersion;
    const marksAreMine = draft.marksTouched && !sheetChanged;
    setDraft({ ...latest, ...(!logChanged && { log: draft.log }), ...(marksAreMine && { marks: draft.marks, marksTouched: true }) });
    setNewer(undefined);
    if (logChanged && !marksAreMine) {
      setDirty(false);
      setRestored(undefined);
      keep(storageKey);
    }
  };
  const takeMine = (saved: Session, from: HTMLElement) => {
    const latest = startOf(saved);
    const next = { ...draft, logVersion: latest.logVersion, sheetVersion: latest.sheetVersion, marksTouched: draft.marksTouched || latest.sheetVersion !== draft.sheetVersion };
    setDraft(next);
    save(next, from);
  };

  return (
    <>
      {restored && (
        <p className="info-note" role="status">
          {t("class.yourUnsavedDraftWasRestoredFromThis")}
        </p>
      )}
      {newer && <Conflict students={students} draft={draft} newer={newer} busy={busy} onSaved={() => takeSaved(newer)} onMine={(from) => takeMine(newer, from)} />}
      {classroom ? (
        <Attendance classroomId={classroom.id} students={students} draft={draft} saved={sheetSaved} busy={busy} onMark={mark} />
      ) : (
        <p className="info-note">{t("class.linkThisScheduleEntryToAClass")}</p>
      )}
      <section className="session-part">
        <h3>{t("class.lessonJournal")}</h3>
        <LogFields
          draft={draft.log}
          disabled={busy}
          onChange={(log) => change({ log })}
          links={<LessonLinks draft={draft.log} subject={slot.subject} subjectId={slot.subjectId} disabled={busy} onChange={(log) => change({ log })} />}
        >
          <Prompts disabled={busy} onPick={(line) => change({ log: { ...draft.log, reflection: withLine(draft.log.reflection, line) } })} />
        </LogFields>
      </section>
      <ErrorNotice error={error} />
      {incomplete && <p className="info-note">{t(`logProblem.${draft.log.status}`)}</p>}
      <div className="session-actions is-sticky">
        <Dismiss disabled={busy}>{t("close")}</Dismiss>
        <button type="button" className="btn btn-primary" disabled={busy || incomplete || Boolean(newer)} onClick={(event) => save(draft, event.currentTarget)}>
          {t(busy ? "class.saving" : "class.save")}
        </button>
      </div>
    </>
  );
}

const withLine = (reflection: string, line: string) => `${reflection}${reflection && !reflection.endsWith("\n") ? "\n" : ""}${line} `.slice(0, 1000);

function Prompts({ disabled, onPick }: { disabled: boolean; onPick: (line: string) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ChevronDownIcon size={18} className={open ? "is-open" : undefined} aria-hidden />
        {t("class.reflectionPrompts")}
      </button>
      {open && (
        <ul className="prompts">
          {[0, 1, 2].map((index) => (
            <li key={index}>
              <button type="button" disabled={disabled} onClick={() => onPick(t(`reflection.${index}`))}>
                {t(`reflection.${index}`)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

type AttendanceProps = { classroomId: string; students: Schemas["Student"][]; draft: Draft; saved: boolean; busy: boolean; onMark: (marks: Marks) => void };

function Attendance({ classroomId, students, draft, saved, busy, onMark }: AttendanceProps) {
  const { t } = useI18n();
  const text = useMarkText();
  return (
    <section className="session-part">
      <div className="session-part-head">
        <h3>{t("class.attendance")}</h3>
        <button type="button" className="btn" disabled={students.length === 0 || busy} onClick={() => onMark(allPresent(students, draft.marks))}>
          {t("class.markAllPresent")}
        </button>
      </div>
      {students.length === 0 ? (
        <p className="info-note">
          {t("class.thisClassHasNoActiveStudentsOn")} <Link href={`/kelas?kelas=${classroomId}`}>{t("class.addStudents")}</Link>
        </p>
      ) : (
        <>
          <p className="counts" role="status" aria-live="polite">
            {text.counts(students, draft.marks)}
            {!draft.marksTouched && saved && t("class.recorded")}
          </p>
          <MarkList students={students} marks={draft.marks} disabled={busy} onMark={(id, mark) => onMark({ ...draft.marks, [id]: mark })} />
        </>
      )}
    </section>
  );
}

type ConflictProps = { students: Schemas["Student"][]; draft: Draft; newer: Session; busy: boolean; onSaved: () => void; onMine: (from: HTMLElement) => void };

function Conflict({ students, draft, newer, busy, onSaved, onMine }: ConflictProps) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const latest = startOf(newer);
  return (
    <section className="conflict" role="alert" aria-label={t("class.compareVersions")}>
      <h3>{errorText(new ApiError(409, "VERSION_CONFLICT", t("class.sessionChangedElsewhere")))}</h3>
      <p>{t("class.yourDraftIsStillOnScreenChoose")}</p>
      {latest.logVersion !== draft.logVersion && (
        <div className="compare">
          <h4>{t("class.lessonJournal")}</h4>
          <LogDifference mine={draft.log} saved={latest.log} />
        </div>
      )}
      {latest.sheetVersion !== draft.sheetVersion && (
        <div className="compare">
          <h4>{t("class.attendance")}</h4>
          <MarkDifference students={students} mine={draft.marks} saved={latest.marks} />
        </div>
      )}
      <div className="session-actions">
        <button type="button" className="btn" disabled={busy} onClick={onSaved}>
          {t("class.useSavedVersion")}
        </button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={(event) => onMine(event.currentTarget)}>
          {t(busy ? "class.saving" : "class.useMyVersion")}
        </button>
      </div>
    </section>
  );
}
