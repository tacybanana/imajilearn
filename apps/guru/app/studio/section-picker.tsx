"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import { CheckIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { pagesOf, splitChoice, type Range } from "./pages";

type Props = {
  material: Schemas["MaterialDetail"];
  /** No page means the whole file. */
  pages: number[];
  onChange: (pages: number[]) => void;
  /** Marks the section that is on screen next to the picker. */
  visiblePage?: number;
  /** While only looking at the file, a section with too much text can still be opened. */
  viewing?: boolean;
  disabled?: boolean;
};

export function SectionPicker({ material, pages, onChange, visiblePage, viewing, disabled }: Props) {
  const { t } = useI18n();
  const [manual, setManual] = useState(false);
  const { picked, rest } = splitChoice(material.sections, pages);
  const whole = pages.length === 0;
  const change = (next: number[]) => onChange(next.length === material.pages ? [] : next);

  const list = useRef<HTMLUListElement>(null);
  const current = visiblePage === undefined ? -1 : material.sections.findIndex(({ first, last }) => visiblePage >= first && visiblePage <= last);
  useEffect(() => {
    const row = list.current?.querySelector("[data-reading-page]")?.getBoundingClientRect();
    const rail = list.current?.closest(".material-source-sidebar");
    if (!row || !rail || rail.scrollHeight <= rail.clientHeight) return;
    const frame = rail.getBoundingClientRect();
    if (row.top < frame.top) rail.scrollTop += row.top - frame.top;
    else if (row.bottom > frame.bottom) rail.scrollTop += row.bottom - frame.bottom;
  }, [current]);

  const entry = (key: string, title: string, on: boolean, toggle: () => void, range?: Range & { tooLong?: boolean }, reading = false) => (
    <li key={key}>
      <button
        type="button"
        disabled={disabled || (range?.tooLong && !viewing)}
        aria-pressed={on}
        aria-current={reading ? "location" : undefined}
        data-reading-page={reading ? "" : undefined}
        onClick={() => {
          setManual(false);
          toggle();
        }}
      >
        <span className="source-section-mark" aria-hidden>
          {on && <CheckIcon size={13} strokeWidth={2.5} />}
        </span>
        <span>
          {title}
          {range && (
            <small>
              {t("studio.pageAbbreviation")} {range.first} - {range.last}
            </small>
          )}
          {range?.tooLong && !viewing && <small>{t("studio.pageTooLong")}</small>}
        </span>
      </button>
    </li>
  );
  return (
    <div className="source-section-picker">
      <ul aria-label={t("studio.materialSections")} ref={list}>
        {entry("whole", t("studio.wholeMaterial"), whole, () => onChange([]), { first: 1, last: material.pages })}
        {material.sections.map((section, index) => {
          const on = picked.includes(section);
          const others = whole ? [] : pages;
          const own = new Set(pagesOf([section]));
          const toggle = () => change(on ? others.filter((page) => !own.has(page)) : pagesOf([section, ...others.map((page) => ({ first: page, last: page }))]));
          return entry(`${section.first}`, section.title || t("studio.pageGroup", { first: section.first, last: section.last }), on, toggle, section, index === current);
        })}
        {!manual &&
          rest.map((range) =>
            entry(`rest-${range.first}`, t("studio.selectedPageSet"), true, () => change(pages.filter((page) => page < range.first || page > range.last)), range),
          )}
      </ul>
      <button type="button" className="source-section-manual" aria-expanded={manual} disabled={disabled} onClick={() => setManual(!manual)}>
        {t("studio.selectPages")}
      </button>
      {manual && <PageRange count={material.pages} pages={pages} disabled={disabled} onChange={change} />}
    </div>
  );
}

function PageRange({ count, pages, disabled, onChange }: { count: number; pages: number[]; disabled?: boolean; onChange: (pages: number[]) => void }) {
  const { t } = useI18n();
  const [typed, setTyped] = useState({ first: String(pages[0] ?? 1), last: String(pages.at(-1) ?? count) });
  const edit = (next: typeof typed) => {
    setTyped(next);
    const [first, last] = [Number(next.first), Number(next.last)];
    if (Number.isInteger(first) && Number.isInteger(last) && first >= 1 && last >= first && last <= count) onChange(pagesOf([{ first, last }]));
  };
  return (
    <div className="source-page-range">
      {(["first", "last"] as const).map((side) => (
        <label key={side}>
          {t(side === "first" ? "studio.from" : "studio.to")}
          <input
            type="number"
            min={side === "first" ? 1 : Number(typed.first) || 1}
            max={count}
            required
            disabled={disabled}
            value={typed[side]}
            onChange={(event) => edit({ ...typed, [side]: event.target.value })}
          />
        </label>
      ))}
    </div>
  );
}
