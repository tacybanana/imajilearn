"use client";

import type { Schemas } from "@imajilearn/api-client";
import { TextArea, TextField, useI18n } from "@imajilearn/ui";
import type { ReactNode } from "react";

type TeachingLog = Schemas["TeachingLog"];
export type LogDraft = Omit<Schemas["LogBody"], "version">;

const statuses = ["TAUGHT", "NOT_TAUGHT", "REPLACED"] as const;

export const draftOf = (log: TeachingLog | null): LogDraft => ({
  status: log?.status ?? "TAUGHT",
  reason: log?.reason ?? "",
  topic: log?.topic ?? "",
  implementation: log?.implementation ?? "",
  reflection: log?.reflection ?? "",
  shareReflection: log?.shareReflection ?? false,
  materialId: log?.materialId ?? null,
  worksheetId: log?.worksheetId ?? null,
  examId: log?.examId ?? null,
});

/** A lesson that did not go ahead as planned needs a reason. */
export const reasonMissing = ({ status, reason }: LogDraft) => status !== "TAUGHT" && !reason.trim();

export const logBody = (draft: LogDraft, version: number): Schemas["LogBody"] => ({ ...draft, reason: draft.status === "TAUGHT" ? "" : draft.reason, version });

type FieldsProps = {
  draft: LogDraft;
  disabled: boolean;
  onChange: (draft: LogDraft) => void;
  /** Sits below the topic. */ links?: ReactNode;
  /** Sits between the reflection and the sharing choice. */ children?: ReactNode;
};

/** What happened in a lesson. Shared by the session sheet and the journal. */
export function LogFields({ draft, disabled, onChange, links, children }: FieldsProps) {
  const { t } = useI18n();
  const replaced = draft.status === "REPLACED";
  return (
    <>
      <div className="choices" role="group" aria-label={t("class.sessionStatus")}>
        {statuses.map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={draft.status === status}
            className={draft.status === status ? "is-on" : undefined}
            disabled={disabled}
            onClick={() => onChange({ ...draft, status })}
          >
            {t(`logStatus.${status}`)}
          </button>
        ))}
      </div>
      {draft.status !== "TAUGHT" && (
        <TextField
          label={t(replaced ? "class.detailsOfTheReplacement" : "class.reasonTheSessionDidntTakePlace")}
          required
          maxLength={200}
          placeholder={t(replaced ? "class.eGCoveredByPakBudiMoved" : "class.eGSchoolMeeting")}
          value={draft.reason}
          disabled={disabled}
          onChange={(event) => onChange({ ...draft, reason: event.target.value })}
        />
      )}
      <TextField
        label={t("class.topicLearningObjective")}
        maxLength={200}
        value={draft.topic}
        disabled={disabled}
        onChange={(event) => onChange({ ...draft, topic: event.target.value })}
      />
      {links}
      <TextArea
        label={t("class.sessionNotes")}
        maxLength={1000}
        placeholder={t("class.eGGroupsCompleted2Of3")}
        value={draft.implementation}
        disabled={disabled}
        onChange={(event) => onChange({ ...draft, implementation: event.target.value })}
      />
      <TextArea
        label={t("class.teacherReflection")}
        maxLength={1000}
        value={draft.reflection}
        disabled={disabled}
        onChange={(event) => onChange({ ...draft, reflection: event.target.value })}
      />
      {children}
      <label className="check">
        <input type="checkbox" checked={draft.shareReflection} disabled={disabled} onChange={(event) => onChange({ ...draft, shareReflection: event.target.checked })} />
        <span>{t("class.allowTheSchoolToReadThisReflection")}</span>
      </label>
    </>
  );
}

const parts = [
  ["reason", "class.reason"],
  ["topic", "class.topic"],
  ["implementation", "class.sessionNotes2"],
  ["reflection", "class.reflection"],
] as const;

/** What differs between the entry on screen and the one saved in the meantime. */
export function LogDifference({ mine, saved }: { mine: LogDraft; saved: LogDraft }) {
  const { t } = useI18n();
  const rows = [
    ...(mine.status === saved.status ? [] : [{ label: t("class.status"), mine: t(`logStatus.${mine.status}`), saved: t(`logStatus.${saved.status}`) }]),
    ...parts.filter(([key]) => mine[key].trim() !== saved[key].trim()).map(([key, label]) => ({ label: t(label), mine: mine[key].trim(), saved: saved[key].trim() })),
  ];
  return (
    <dl>
      {rows.map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd>
            <span>
              <b>{t("class.myVersion2")}</b> {row.mine || "—"}
            </span>
            <span>
              <b>{t("class.saved2")}</b> {row.saved || "—"}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
