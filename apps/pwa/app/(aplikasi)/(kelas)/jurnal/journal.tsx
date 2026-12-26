"use client";

import { EditLog } from "@guru/(ruang)/jurnal/log-dialogs";
import { useJournal } from "@guru/classwork/journal-filter";
import { useMarkText } from "@guru/classwork/marks";
import { SessionSheet } from "@guru/classwork/session-sheet";
import { Problem } from "@guru/classwork/shell";
import { Skeleton } from "@guru/skeleton";
import type { Schemas } from "@imajilearn/api-client";
import { dayText, TextField, useI18n } from "@imajilearn/ui";
import { clock } from "@imajilearn/ui/official";
import { NotebookPenIcon, PencilLineIcon } from "lucide-react";
import { useState } from "react";
import { PageTitle } from "../../shell";

type TeachingLog = Schemas["TeachingLog"];
type Missing = Schemas["MissingLesson"];

export function Journal() {
  const { t, lang } = useI18n();
  const { month, setMonth, state } = useJournal({});
  const { data, error, reload } = state;
  const [recording, setRecording] = useState<Missing>();
  const [editing, setEditing] = useState<TeachingLog>();
  return (
    <>
      <PageTitle title={t("pwa.journal")} />
      <div className="class-page">
        <TextField label={t("pwa.month")} type="month" value={month} onChange={(event) => event.target.value && setMonth(event.target.value)} />
        {!data ? (
          error ? (
            <Problem error={error} retry={reload} />
          ) : (
            <Skeleton label={t("pwa.loadingJournal")} />
          )
        ) : (
          <>
            {data.missing.length > 0 && (
              <section className="class-part" aria-labelledby="missing-title">
                <h3 id="missing-title">{t("pwa.missingLogCount", { count: data.missing.length })}</h3>
                <p className="info-note">{t("pwa.missingLogsHelp")}</p>
                <ul className="class-cards">
                  {data.missing.map((lesson) => (
                    <li key={`${lesson.slotId}|${lesson.day}`}>
                      <LessonHead lesson={lesson} />
                      <div>
                        <button type="button" className="btn btn-primary" onClick={() => setRecording(lesson)}>
                          <NotebookPenIcon size={16} aria-hidden />
                          {t("pwa.logNow")}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="class-part" aria-labelledby="saved-title">
              <h3 id="saved-title">
                {t("pwa.journalShort")} {dayText(month, lang, { month: "long", year: "numeric" })} ({data.logs.length})
              </h3>
              {data.logs.length === 0 ? (
                <p className="info-note">{t("pwa.emptyJournal")}</p>
              ) : (
                <ul className="class-cards">
                  {data.logs.map((log) => (
                    <Entry key={log.id} log={log} onEdit={() => setEditing(log)} />
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
      {recording && <SessionSheet lesson={{ ...recording, id: recording.slotId }} day={recording.day} onClose={() => setRecording(undefined)} onChanged={reload} />}
      {editing && (
        <EditLog
          log={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            reload();
          }}
        />
      )}
    </>
  );
}

function LessonHead({ lesson }: { lesson: Pick<TeachingLog, "subject" | "className" | "day" | "start" | "end"> }) {
  const { t, lang } = useI18n();
  return (
    <>
      <h3>
        {lesson.subject} · {t("pwa.className", { name: lesson.className })}
      </h3>
      <p className="info-note">
        {dayText(lesson.day, lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {clock(lesson.start)}–{clock(lesson.end)}
      </p>
    </>
  );
}

function Entry({ log, onEdit }: { log: TeachingLog; onEdit: () => void }) {
  const { t } = useI18n();
  const text = useMarkText();
  const lines = [
    ["pwa.reasonLabel", log.reason],
    ["pwa.topicLabel", log.topic],
    ["pwa.deliveryLabel", log.implementation],
    ["pwa.reflectionLabel", log.reflection],
  ] as const;
  return (
    <li>
      <LessonHead lesson={log} />
      <p>
        <span className={log.status === "TAUGHT" ? "lesson-badge" : "lesson-badge is-open"}>{t(`logStatus.${log.status}`)}</span>
        {log.presence && ` ${text.presence(log.presence)}`}
      </p>
      {lines
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <p key={label}>
            <strong>{t(label)}</strong> {value}
          </p>
        ))}
      <div>
        <button type="button" className="btn" onClick={onEdit}>
          <PencilLineIcon size={16} aria-hidden />
          {t("pwa.editJournalAction")}
        </button>
      </div>
    </li>
  );
}
