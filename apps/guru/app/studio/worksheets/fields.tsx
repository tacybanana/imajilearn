"use client";

import { useI18n } from "@imajilearn/ui";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useId, type ReactNode } from "react";
import type { Problem, Problems } from "./worksheet";

export function ProblemText({ problem }: { problem?: Problem }) {
  const { t } = useI18n();
  return problem && <p className="lkpd-inline-error">{t(problem.key, problem.values)}</p>;
}

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  limit: number;
  problem?: Problem;
  placeholder?: string;
  /** Height of a text area in pixels. Without it the field has one line. */
  lines?: number;
  className?: string;
};

/** A field that lets a teacher type past the limit and tells them, instead of cutting pasted text. */
export function LimitedField({ label, value, onChange, limit, problem, placeholder, lines, className = "lkpd-panel-field" }: FieldProps) {
  const id = useId();
  const { length } = [...value.trim()];
  const shared = { id, value, placeholder, onChange: (event: { target: { value: string } }) => onChange(event.target.value) };
  return (
    <div className={className}>
      <div className="lkpd-panel-field-head">
        <label htmlFor={id}>{label}</label>
        <span className={`lkpd-char-count${length > limit ? " is-over" : ""}`}>
          {length}/{limit}
        </span>
      </div>
      {lines ? <textarea {...shared} style={{ minHeight: lines }} /> : <input {...shared} />}
      <ProblemText problem={problem} />
    </div>
  );
}

export function SectionHead({ title, add, full, onAdd }: { title: string; add: string; full: boolean; onAdd: () => void }) {
  return (
    <div className="lkpd-editor-section-head">
      <h3>{title}</h3>
      <button type="button" className="btn" disabled={full} onClick={onAdd}>
        <PlusIcon size={16} aria-hidden />
        {add}
      </button>
    </div>
  );
}

export function RemoveButton({ label, title, disabled, onClick }: { label: string; title: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="icon-btn" aria-label={label} title={title} disabled={disabled} onClick={onClick}>
      <Trash2Icon size={16} aria-hidden />
    </button>
  );
}

export const replaced = <T,>(list: T[], index: number, value: T) => list.map((item, i) => (i === index ? value : item));
export const without = <T,>(list: T[], index: number) => list.filter((_, i) => i !== index);

type LinesProps = {
  title: string;
  values: string[];
  onChange: (values: string[], removed?: number) => void;
  limit: { min: number; max: number };
  placeholder: string;
  add: string;
  /** What one line is called, for example "Langkah". */
  item: string;
  problems: Problems;
  path: string;
};

export function Lines({ title, values, onChange, limit, placeholder, add, item, problems, path }: LinesProps) {
  const { t } = useI18n();
  return (
    <div className="lkpd-editor-section">
      <SectionHead title={`${title} (${values.length}/${limit.max})`} add={add} full={values.length >= limit.max} onAdd={() => onChange([...values, ""])} />
      <div className="lkpd-list-editor">
        {values.map((value, i) => (
          <div key={i}>
            <div className="lkpd-list-editor-row">
              <input aria-label={`${item} ${i + 1}`} placeholder={placeholder} value={value} onChange={(event) => onChange(replaced(values, i, event.target.value))} />
              <RemoveButton
                label={t("studio.deleteNumbered", { label: item.toLowerCase(), count: i + 1 })}
                title={t("studio.delete")}
                disabled={values.length <= limit.min}
                onClick={() => onChange(without(values, i), i)}
              />
            </div>
            <ProblemText problem={problems[`${path}.${i}`]} />
          </div>
        ))}
      </div>
    </div>
  );
}

type CardsProps<T> = {
  title: string;
  /** Missing where the number of cards is fixed. */
  add?: { label: string; item: () => T };
  items: T[];
  onChange: (items: T[]) => void;
  limit: { min: number; max: number };
  name: (number: number) => string;
  remove: { label: (number: number) => string; title: string };
  problems: Problems;
  path: string;
  children: (item: T, set: (patch: Partial<T>) => void, problem: (field: string) => Problem | undefined) => ReactNode;
};

export function Cards<T extends { id: string }>({ title, add, items, onChange, limit, name, remove, problems, path, children }: CardsProps<T>) {
  return (
    <div className="lkpd-editor-section">
      {add ? (
        <SectionHead title={title} add={add.label} full={items.length >= limit.max} onAdd={() => onChange([...items, add.item()])} />
      ) : (
        <div className="lkpd-editor-section-head">
          <h3>{title}</h3>
        </div>
      )}
      <div className="lkpd-entries-list">
        {items.map((item, i) => {
          const problem = (field: string) => problems[`${path}.${i}.${field}`];
          const wrong = Object.keys(item).some(problem);
          return (
            <div key={item.id} className={`lkpd-panel-card${wrong ? " has-error" : ""}`}>
              <div className="lkpd-panel-card-head">
                <strong>{name(i + 1)}</strong>
                {add && <RemoveButton label={remove.label(i + 1)} title={remove.title} disabled={items.length <= limit.min} onClick={() => onChange(without(items, i))} />}
              </div>
              {children(item, (patch) => onChange(replaced(items, i, { ...item, ...patch })), problem)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
