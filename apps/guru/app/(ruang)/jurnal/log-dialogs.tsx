"use client";

import { api, ApiError, call, type Schemas } from "@imajilearn/api-client";
import { dayText, Dialog, Dismiss, ErrorNotice, useAction, useI18n } from "@imajilearn/ui";
import { useState, type FormEvent } from "react";
import { draftOf, LogDifference, LogFields, logBody, reasonMissing } from "../../classwork/teaching-log";
import { AskDelete, useNotify } from "../../notify";

type TeachingLog = Schemas["TeachingLog"];

const longDay = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;

export function EditLog({ log, onClose, onSaved }: { log: TeachingLog; onClose: () => void; onSaved: () => void }) {
  const { t, lang } = useI18n();
  const notify = useNotify();
  const { run, busy, error } = useAction();
  const [draft, setDraft] = useState(() => draftOf(log));
  const [version, setVersion] = useState(log.version);
  const [newer, setNewer] = useState<TeachingLog>();
  const incomplete = reasonMissing(draft);
  const save = (at: number) =>
    run(async () => {
      setNewer(undefined);
      setVersion(at);
      try {
        await call(api.PUT("/api/v1/journal/{id}", { params: { path: { id: log.id } }, body: logBody(draft, at) }));
      } catch (caught) {
        if (!(caught instanceof ApiError) || caught.code !== "VERSION_CONFLICT") throw caught;
        const { logs } = await call(api.GET("/api/v1/journal", { params: { query: { month: log.day.slice(0, 7) } } }));
        const latest = logs.find((item) => item.id === log.id);
        if (!latest) throw caught;
        return setNewer(latest);
      }
      notify(t("class.journalEntryUpdated"));
      onSaved();
    });
  return (
    <Dialog title={t("class.editJournalEntry")} className="is-large" locked={busy} onClose={onClose}>
      <form
        className="session"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void save(version);
        }}
      >
        <p className="session-meta">
          <span>
            {log.subject} {t("class.dotClass")} {log.className}
          </span>
          <span>{dayText(log.day, lang, longDay)}</span>
        </p>
        <LogFields draft={draft} disabled={busy} onChange={setDraft} />
        <ErrorNotice error={error} />
        {newer && (
          <section className="conflict" role="alert" aria-label={t("class.compareVersions")}>
            <h3>{t("class.sessionChangedElsewhere")}</h3>
            <div className="compare">
              <LogDifference mine={draft} saved={draftOf(newer)} />
            </div>
            <div className="session-actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setDraft(draftOf(newer));
                  setVersion(newer.version);
                  setNewer(undefined);
                }}
              >
                {t("class.useSavedVersion")}
              </button>
              <button type="button" className="btn btn-primary" disabled={incomplete} onClick={() => save(newer.version)}>
                {t("class.useMyVersion")}
              </button>
            </div>
          </section>
        )}
        {incomplete && <p className="info-note">{t(`logProblem.${draft.status}`)}</p>}
        <div className="session-actions">
          <Dismiss disabled={busy} />
          <button className="btn btn-primary" disabled={busy || incomplete || Boolean(newer)}>
            {t(busy ? "class.saving" : "class.save")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function DeleteLog({ log, onClose, onDeleted }: { log: TeachingLog; onClose: () => void; onDeleted: () => void }) {
  const { t, lang } = useI18n();
  const notify = useNotify();
  return (
    <AskDelete
      title={t("class.deleteThisJournalEntry")}
      body={
        <p>
          {log.subject} {t("class.dotClass")} {log.className}, {dayText(log.day, lang, longDay)}
          {t("class.classAttendanceRecordsAreKept")}
        </p>
      }
      action={t("class.deleteJournalEntry")}
      onClose={onClose}
      onConfirm={async () => {
        await call(api.DELETE("/api/v1/journal/{id}", { params: { path: { id: log.id }, query: { version: log.version } } }));
        notify(t("class.journalEntryDeleted"), "delete");
        onDeleted();
      }}
    />
  );
}
