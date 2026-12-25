"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import { MessageSquareTextIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

export type Mark = Pick<Schemas["Mark"], "status" | "note">;
export type Marks = Record<string, Mark>;
type Student = Pick<Schemas["Student"], "id" | "name" | "rollNumber">;

const statuses = ["H", "S", "I", "A"] as const;
const present: Mark = { status: "H", note: "" };

export const allPresent = (students: Student[], before: Marks = {}): Marks => Object.fromEntries(students.map(({ id }) => [id, { status: "H", note: before[id]?.note ?? "" }]));

/** Every student has a mark on screen. Someone without a saved one starts as present. */
export const marksOf = (students: Student[], saved: Schemas["Mark"][]): Marks => ({
  ...allPresent(students),
  ...Object.fromEntries(saved.map(({ studentId, status, note }) => [studentId, { status, note }])),
});

export const marksBody = (students: Student[], marks: Marks) =>
  students.map(({ id }) => ({ studentId: id, status: (marks[id] ?? present).status, note: (marks[id] ?? present).note.trim() }));

const same = (a: Mark, b: Mark) => a.status === b.status && a.note.trim() === b.note.trim();

export function useMarkText() {
  const { t } = useI18n();
  const presence = ({ H, S, I, A }: Schemas["Presence"]) => t("attendance.counts", { present: H, sick: S, excused: I, unexcused: A });
  return {
    presence,
    counts: (students: Student[], marks: Marks) => {
      const count = (status: Mark["status"]) => students.filter(({ id }) => (marks[id] ?? present).status === status).length;
      return presence({ H: count("H"), S: count("S"), I: count("I"), A: count("A") });
    },
    mark: ({ status, note }: Mark) => (note.trim() ? `${t(`attendance.${status}`)} (${note.trim()})` : t(`attendance.${status}`)),
  };
}

type ListProps = { students: Student[]; marks: Marks; disabled: boolean; noteLabel?: ReactNode; onMark: (studentId: string, mark: Mark) => void };

export function MarkList({ students, marks, disabled, noteLabel, onMark }: ListProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <ul className="marks">
      {students.map(({ id, name, rollNumber }) => {
        const mark = marks[id] ?? present;
        return (
          <li key={id} className={`mark is-${mark.status}`}>
            <div className="mark-main">
              <span className="mark-roll">{rollNumber}</span>
              <span className="mark-name">{name}</span>
              <select
                className="mark-status"
                data-status={mark.status}
                value={mark.status}
                disabled={disabled}
                aria-label={t("class.tapToChange", { name, status: t(`attendance.${mark.status}`) })}
                onChange={(event) => onMark(id, { ...mark, status: event.target.value as Mark["status"] })}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status} · {t(`attendance.${status}`)}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className={`${noteLabel ? "btn btn-plain" : "icon-btn"}${mark.note ? " has-note" : ""}`}
              aria-label={noteLabel ? undefined : t("class.noteFor", { name })}
              aria-expanded={Boolean(open[id])}
              onClick={() => setOpen({ ...open, [id]: !open[id] })}
            >
              {noteLabel ?? <MessageSquareTextIcon size={17} aria-hidden />}
            </button>
            {open[id] && (
              <input
                className="mark-note"
                aria-label={t("class.shortNoteFor", { name })}
                maxLength={120}
                placeholder={t("class.shortNoteOptional")}
                value={mark.note}
                disabled={disabled}
                onChange={(event) => onMark(id, { ...mark, note: event.target.value })}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** What differs between the marks on screen and those someone saved in the meantime. */
export function MarkDifference({ students, mine, saved }: { students: Student[]; mine: Marks; saved: Marks }) {
  const { t } = useI18n();
  const text = useMarkText();
  const rows = students.filter(({ id }) => !same(mine[id] ?? present, saved[id] ?? present));
  return (
    <>
      <p>
        {t("class.myVersion")} {text.counts(students, mine)}
        <br />
        {t("class.savedVersion")} {text.counts(students, saved)}
      </p>
      {rows.length > 0 && (
        <ul>
          {rows.slice(0, 12).map(({ id, name }) => (
            <li key={id}>
              {name}
              {t("class.mine")} {text.mark(mine[id] ?? present)} {t("class.saved")} {text.mark(saved[id] ?? present)}
            </li>
          ))}
        </ul>
      )}
      {rows.length > 12 && (
        <p>
          {t("class.and")} {rows.length - 12} {t("class.otherStudentsHaveDifferences")}
        </p>
      )}
    </>
  );
}
