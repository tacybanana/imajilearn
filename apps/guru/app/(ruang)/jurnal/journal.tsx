"use client";

import type { Schemas } from "@imajilearn/api-client";
import { dayText, download, useAction, useErrorText, useI18n } from "@imajilearn/ui";
import { clock } from "@imajilearn/ui/official";
import { FileSpreadsheetIcon, NotebookPenIcon, PencilLineIcon, PrinterIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { JournalFilters, useJournal, type JournalStart } from "../../classwork/journal-filter";
import { useMarkText } from "../../classwork/marks";
import { SessionSheet } from "../../classwork/session-sheet";
import { ClassPage, Problem } from "../../classwork/shell";
import { termOf } from "../../classwork/term";
import { useNotify } from "../../notify";
import { Skeleton } from "../../skeleton";
import { DeleteLog, EditLog } from "./log-dialogs";

type TeachingLog = Schemas["TeachingLog"];
type Missing = Schemas["MissingLesson"];

const longDay = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;

export function Journal({ start }: { start: JournalStart }) {
  const { t, lang } = useI18n();
  const filter = useJournal(start);
  const { month, state } = filter;
  const { data } = state;
  const [recording, setRecording] = useState<Missing>();
  const [editing, setEditing] = useState<TeachingLog>();
  const [removing, setRemoving] = useState<TeachingLog>();
  const term = termOf(`${month}-01`);

  return (
    <ClassPage
      title={t("class.teachingJournal")}
      classroomId={filter.classroomId}
      actions={<JournalActions query={filter.query} exportQuery={filter.exportQuery} ready={Boolean(data)} />}
    >
      <div className="toolbar">
        <JournalFilters filter={filter} />
      </div>
      {data ? (
        <>
          {data.missing.length > 0 && <MissingLessons lessons={data.missing} onRecord={setRecording} />}
          <section className="journal" aria-labelledby="journal-title">
            <h2 id="journal-title">
              {t("class.journal")} {dayText(month, lang, { month: "long", year: "numeric" })} ({data.logs.length})
            </h2>
            {data.logs.length === 0 ? (
              <div className="empty">
                <NotebookPenIcon size={34} aria-hidden />
                <h3>{t("class.noJournalEntriesThisMonth")}</h3>
                <p>{t("class.selectStartClassFromHomeOrThe")}</p>
                <Link className="btn btn-primary" href="/jadwal">
                  {t("class.openTeachingSchedule")}
                </Link>
              </div>
            ) : (
              <ul className="journal-list">
                {data.logs.map((log) => (
                  <Entry key={log.id} log={log} onEdit={() => setEditing(log)} onDelete={() => setRemoving(log)} />
                ))}
              </ul>
            )}
          </section>
          <p className="info-note">
            {t("class.semester")} {t(term.semester === 1 ? "class.1Odd" : "class.2Even")} {t("class.ofSchoolYear")} {term.year}/{term.year + 1}.
          </p>
        </>
      ) : state.error ? (
        <Problem error={state.error} retry={state.reload} />
      ) : (
        <Skeleton label={t("class.loadingJournal")} />
      )}
      {recording && <SessionSheet lesson={{ ...recording, id: recording.slotId }} day={recording.day} onClose={() => setRecording(undefined)} onChanged={state.reload} />}
      {editing && (
        <EditLog
          log={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            state.reload();
          }}
        />
      )}
      {removing && <DeleteLog log={removing} onClose={() => setRemoving(undefined)} onDeleted={state.reload} />}
    </ClassPage>
  );
}

function JournalActions({ query, exportQuery, ready }: { query: string; exportQuery: string; ready: boolean }) {
  const { t } = useI18n();
  const notify = useNotify();
  const errorText = useErrorText();
  const { run, busy } = useAction();
  const save = () =>
    run(() =>
      download(`/api/v1/journal/export?${exportQuery}`).then(
        () => notify(t("class.teachingJournalExcelFileDownloaded")),
        (error) => notify(errorText(error), "error"),
      ),
    );
  return (
    <>
      <button type="button" className="btn" disabled={busy || !ready} onClick={save}>
        <FileSpreadsheetIcon size={17} aria-hidden />
        {t(busy ? "class.preparing" : "class.downloadTeachingJournalExcelFileXlsx")}
      </button>
      <Link className="btn btn-primary" href={`/cetak/jurnal?${query}`}>
        <PrinterIcon size={17} aria-hidden />
        {t("class.printA4Journal")}
      </Link>
    </>
  );
}

function LessonHead({ lesson }: { lesson: Pick<TeachingLog, "subject" | "className" | "day" | "start" | "end"> }) {
  const { t, lang } = useI18n();
  return (
    <header>
      <h3>
        {lesson.subject} {t("class.dotClass")} {lesson.className}
      </h3>
      <span className="journal-meta">
        {dayText(lesson.day, lang, longDay)} · {clock(lesson.start)}–{clock(lesson.end)}
      </span>
    </header>
  );
}

function MissingLessons({ lessons, onRecord }: { lessons: Missing[]; onRecord: (lesson: Missing) => void }) {
  const { t } = useI18n();
  return (
    <section className="journal" aria-labelledby="missing-title">
      <h2 id="missing-title">
        {t("class.unrecorded")}
        {lessons.length})
      </h2>
      <p className="info-note">{t("class.pastTeachingSessionsWithNoJournalEntry")}</p>
      <ul className="journal-list">
        {lessons.map((lesson) => (
          <li key={`${lesson.slotId}-${lesson.day}`} className="journal-item is-missing">
            <LessonHead lesson={lesson} />
            <div className="journal-actions">
              <button type="button" className="btn btn-primary" onClick={() => onRecord(lesson)}>
                <NotebookPenIcon size={16} aria-hidden />
                {t("class.recordNow")}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Entry({ log, onEdit, onDelete }: { log: TeachingLog; onEdit: () => void; onDelete: () => void }) {
  const { t } = useI18n();
  const text = useMarkText();
  const lines = [
    ["class.reason", log.reason],
    ["class.topic", log.topic],
    ["class.sessionNotes2", log.implementation],
    ["class.reflection", log.reflection],
  ] as const;
  return (
    <li className="journal-item">
      <LessonHead lesson={log} />
      <div className="journal-meta">
        <span className={log.status === "TAUGHT" ? "pill is-pass" : "pill is-empty"}>{t(`logStatus.${log.status}`)}</span>
        {log.presence && <span>{text.presence(log.presence)}</span>}
      </div>
      {lines
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <p key={label}>
            <strong>{t(label)}</strong> {value}
          </p>
        ))}
      <div className="journal-actions">
        <button type="button" className="btn" onClick={onEdit}>
          <PencilLineIcon size={16} aria-hidden />
          {t("class.edit")}
        </button>
        <button type="button" className="btn btn-danger" onClick={onDelete}>
          <Trash2Icon size={16} aria-hidden />
          {t("class.delete")}
        </button>
      </div>
    </li>
  );
}
