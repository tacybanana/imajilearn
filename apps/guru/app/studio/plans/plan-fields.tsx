"use client";

import { useI18n } from "@imajilearn/ui";
import { useId } from "react";
import { attachmentLimit, phaseOf, times, type Attachment, type Paper, type Time } from "./plan";

type PickListProps = { options: [id: string, label: string][]; value: string[]; limit: number; onChange: (value: string[]) => void };

/** A checklist that stops at its limit. */
export function PickList({ options, value, limit, onChange }: PickListProps) {
  return (
    <ul className="lp-pick-list">
      {options.map(([id, label]) => {
        const checked = value.includes(id);
        const blocked = !checked && value.length >= limit;
        return (
          <li key={id}>
            <label className={`lp-pick${blocked ? " is-disabled" : ""}`}>
              <input type="checkbox" checked={checked} disabled={blocked} onChange={() => onChange(checked ? value.filter((item) => item !== id) : [...value, id])} />
              <span>{label}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

type AttachmentProps = { value: Attachment[]; worksheets: Paper[]; exams: Paper[]; disabled?: boolean; onChange: (value: Attachment[]) => void };

export function AttachmentFields({ value, worksheets, exams, disabled, onChange }: AttachmentProps) {
  const { t } = useI18n();
  return [["worksheet", "studio.lkpdAttachments", worksheets] as const, ["exam", "studio.examAttachments", exams] as const].map(([kind, label, papers]) => {
    const chosen = value.filter((item) => item.kind === kind);
    // A paper that was deleted stays in the list as long as the plan names it.
    const titles = new Map([...papers, ...chosen].map(({ id, title }) => [id, title]));
    return (
      <fieldset key={kind} className="lkpd-field" disabled={disabled}>
        <legend>
          {t(label)} ({chosen.length} / {attachmentLimit})
        </legend>
        {titles.size ? (
          <PickList
            options={[...titles]}
            value={chosen.map(({ id }) => id)}
            limit={attachmentLimit}
            onChange={(ids) => onChange([...value.filter((item) => item.kind !== kind), ...ids.map((id) => ({ kind, id, title: titles.get(id)! }))])}
          />
        ) : (
          <p>{t("studio.emptySavedDocuments")}</p>
        )}
      </fieldset>
    );
  });
}

type TermProps = { grade: number; semester: 1 | 2; disabled?: boolean; onGrade: (grade: number) => void; onSemester: (semester: 1 | 2) => void };

export function TermFields({ grade, semester, disabled, onGrade, onSemester }: TermProps) {
  const { t } = useI18n();
  const id = useId();
  return (
    <div className="lkpd-field-pair">
      <div className="lkpd-field">
        <label htmlFor={`${id}-grade`}>{t("studio.grade")}</label>
        <select id={`${id}-grade`} className="input" value={grade} disabled={disabled} onChange={(event) => onGrade(Number(event.target.value))}>
          {[1, 2, 3, 4, 5, 6].map((count) => (
            <option key={count} value={count}>
              {t("studio.gradeNumber", { count })}
            </option>
          ))}
        </select>
        <span className="lp-badge">{t("studio.phaseCode", { phase: phaseOf(grade) })}</span>
      </div>
      <div className="lkpd-field">
        <label htmlFor={`${id}-semester`}>{t("studio.semester")}</label>
        <select id={`${id}-semester`} className="input" value={semester} disabled={disabled} onChange={(event) => onSemester(Number(event.target.value) as 1 | 2)}>
          <option value={1}>{t("studio.semesterOne")}</option>
          <option value={2}>{t("studio.semesterTwo")}</option>
        </select>
      </div>
    </div>
  );
}

export function TimeFields({ value, disabled, onChange }: { value: Time; disabled?: boolean; onChange: (patch: Partial<Time>) => void }) {
  const { t } = useI18n();
  const id = useId();
  return (
    <div className="lp-grid">
      {times.map(({ field, label, min, max }) => (
        <div className="lkpd-field" key={field}>
          <label htmlFor={`${id}-${field}`}>
            {t(label)} ({min}–{max})
          </label>
          <input
            id={`${id}-${field}`}
            type="number"
            min={min}
            max={max}
            disabled={disabled}
            value={Number.isNaN(value[field]) ? "" : value[field]}
            onChange={(event) => onChange({ [field]: event.target.valueAsNumber })}
          />
        </div>
      ))}
    </div>
  );
}
