"use client";

import type { Schemas } from "@imajilearn/api-client";
import { CheckCircleIcon, type Icon } from "@phosphor-icons/react";
import { useId, useRef, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { SelectField } from "../controls";
import "./review.css";

export type WorkKind = Schemas["Copy"]["kind"];
export const workKinds: Record<WorkKind, string> = { MATERIAL: "Materi", LKPD: "LKPD", EXAM: "Naskah ujian" };
export const focusLabel: Record<Schemas["SupervisionNote"]["focus"], string> = { PLANNING: "Perencanaan", DELIVERY: "Pelaksanaan", ASSESSMENT: "Asesmen" };

/** Subject and grade of a piece of work. Both can be missing. */
export const scopeText = ({ subject, grade }: { subject: string; grade: number }) => [subject, grade > 0 && `Kelas ${grade}`].filter(Boolean).join(", ");

const numbers = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
export const numberText = (value: number | null, unit = "") => (value === null ? "Belum ada" : `${numbers.format(value)}${unit}`);

export function LiveBadge({ children = "Data langsung sekolah" }: { children?: ReactNode }) {
  return (
    <span className="badge badge-success">
      <CheckCircleIcon size={14} aria-hidden /> {children}
    </span>
  );
}

export type TabItem<T extends string> = { id: T; label: string; icon: Icon };

type TabSetProps<T extends string> = { label: string; tabs: TabItem<T>[]; value: T; onChange: (id: T) => void; children: ReactNode };

/** Tabs that change what is on screen without changing the address. */
export function TabSet<T extends string>({ label, tabs, value, onChange, children }: TabSetProps<T>) {
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  const move = (event: KeyboardEvent) => {
    const current = tabs.findIndex((tab) => tab.id === value);
    const next = { ArrowRight: (current + 1) % tabs.length, ArrowLeft: (current - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(tabs[next]!.id);
    const target = list.current?.children[next] as HTMLElement;
    target.focus();
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  };
  return (
    <>
      <div className="review-tabs no-print" role="tablist" aria-label={label} ref={list} onKeyDown={move}>
        {tabs.map(({ id, label: name, icon: TabIcon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${base}-${id}`}
            aria-selected={id === value}
            aria-controls={id === value ? `${base}-panel` : undefined}
            tabIndex={id === value ? 0 : -1}
            onClick={() => onChange(id)}
          >
            <TabIcon size={17} aria-hidden />
            {name}
          </button>
        ))}
      </div>
      <div key={value} className="review-panel" role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-${value}`} tabIndex={0}>
        {children}
      </div>
    </>
  );
}

type FilterProps = Omit<ComponentProps<typeof SelectField>, "onChange" | "children"> & { onChange: (value: string) => void; options: (readonly [string | number, string])[] };

export function Filter({ onChange, options, ...select }: FilterProps) {
  return (
    <SelectField {...select} onChange={(event) => onChange(event.target.value)}>
      {options.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}

export function TableFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="table-frame review-table" role="region" aria-label={label} tabIndex={0}>
      <table className="table">{children}</table>
    </div>
  );
}

export function Kpis({ items }: { items: { label: string; value: ReactNode; note?: string }[] }) {
  return (
    <dl className="kpis no-print">
      {items.map(({ label, value, note }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value}
            {note && <small>{note}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Label and value pairs. Empty values are left out. */
export function Pairs({ items }: { items: (readonly [string, ReactNode])[] }) {
  const shown = items.filter(([, value]) => value !== undefined && value !== null && value !== "");
  if (shown.length === 0) return null;
  return (
    <dl className="review-pairs">
      {shown.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Only paper shows this, because the frame of the app is not printed. */
export function PrintHeading({ school, title, detail }: { school: ReactNode; title: string; detail: string }) {
  return (
    <header className="print-only review-print-heading">
      {typeof school === "string" ? <strong>{school}</strong> : school}
      <h2>{title}</h2>
      <p>{detail}</p>
    </header>
  );
}
