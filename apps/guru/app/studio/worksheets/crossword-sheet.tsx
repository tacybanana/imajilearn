"use client";

import { useI18n } from "@imajilearn/ui";
import type { CSSProperties } from "react";
import { KeySheet, Sheets, StudentSheet, useKeyTexts, type SheetView } from "./sheet";
import { typeNames, type Grid, type Section } from "./worksheet";

type Word = Grid["words"][number];
type Entry = Section<"crossword">["entries"][number];

/** Above this many rows the clues start on the next printed page. */
const rowsBesideClues = 14;

export function CrosswordSheet({ grid, ...view }: SheetView & { grid: Grid }) {
  const { t } = useI18n();
  const { worksheet } = view;
  const { grade, body } = worksheet;
  const entries = new Map(body.crossword!.entries.map((entry) => [entry.id, entry]));
  const across = grid.words.filter(({ down }) => !down);
  const down = grid.words.filter((word) => word.down);
  return (
    <Sheets
      {...view}
      {...useKeyTexts()}
      note={t("studio.crosswordKeyPrintNote")}
      student={
        <StudentSheet worksheet={worksheet} label={t("studio.crosswordStudentSheet")} kind={typeNames.crossword}>
          <Cells grid={grid} grade={grade} label={t("studio.crosswordStudentGrid")} />
          {body.wordBank && grid.words.length > 0 && <Bank title="Bank Kata:" label={t("studio.wordBank")} words={grid.words.map(({ letters }) => letters).sort()} />}
          <div className={`lkpd-clues${grid.height > rowsBesideClues ? " is-next-page" : ""}`}>
            <Clues title="Mendatar" words={across} entries={entries} />
            <Clues title="Menurun" words={down} entries={entries} />
          </div>
        </StudentSheet>
      }
      teacher={
        <KeySheet worksheet={worksheet} label={t("studio.crosswordTeacherSheet")} kicker="Kunci Jawaban &amp; Daftar Kata Guru">
          <Cells grid={grid} grade={grade} label={t("studio.crosswordAnswerKeyGrid")} filled />
          <div className="lkpd-clues">
            <Clues title="Kunci Mendatar" words={across} entries={entries} answers />
            <Clues title="Kunci Menurun" words={down} entries={entries} answers />
          </div>
        </KeySheet>
      }
    />
  );
}

export function Bank({ title, label, words }: { title: string; label: string; words: string[] }) {
  return (
    <section className="lkpd-word-bank" aria-label={label}>
      <strong>{title}</strong>
      <ul className="lkpd-word-bank-list">
        {words.map((word) => (
          <li key={word}>{word}</li>
        ))}
      </ul>
    </section>
  );
}

function Cells({ grid, grade, label, filled }: { grid: Grid; grade: number; label: string; filled?: boolean }) {
  const { t } = useI18n();
  const { width, height, words } = grid;
  if (!width) return null;
  const letters = new Map<string, string>();
  const numbers = new Map<string, number>();
  for (const { letters: text, row, col, down, number } of words) {
    numbers.set(`${row},${col}`, number);
    [...text].forEach((letter, k) => letters.set(down ? `${row + k},${col}` : `${row},${col + k}`, letter));
  }
  const style = {
    "--tts-cell-print": width <= 14 ? (grade <= 2 ? "9.5mm" : "9mm") : width <= 18 ? "8.5mm" : "8mm",
    "--tts-cell-screen": width <= 12 ? "36px" : width <= 16 ? "32px" : "28px",
  } as CSSProperties;
  return (
    <div className="lkpd-tts-grid-scroll" role="region" aria-label={label}>
      <table className="lkpd-tts-table" style={style} aria-label={label}>
        <tbody>
          {Array.from({ length: height }, (_, row) => (
            <tr key={row}>
              {Array.from({ length: width }, (_, col) => {
                const at = `${row},${col}`;
                const letter = letters.get(at);
                const number = numbers.get(at);
                if (!letter) {
                  return (
                    <td key={col} className="lkpd-tts-cell is-block" aria-hidden>
                      <svg className="lkpd-tts-hatch" viewBox="0 0 16 16" focusable="false">
                        <path d="M-2 6L6 -2M-2 14L14 -2M2 18L18 2M10 18L18 10" stroke="#334155" strokeWidth="1.4" />
                      </svg>
                    </td>
                  );
                }
                const name = filled
                  ? t("studio.crosswordGridCell", { row: row + 1, column: col + 1, letter })
                  : number
                    ? t("studio.crosswordAnswerNumber", { count: number })
                    : t("studio.crosswordAnswerCell");
                return (
                  <td key={col} className="lkpd-tts-cell is-open" aria-label={name}>
                    {number && <span className="lkpd-tts-num">{number}</span>}
                    {filled && <span className="lkpd-tts-letter">{letter}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Clues({ title, words, entries, answers }: { title: string; words: Word[]; entries: Map<string, Entry>; answers?: boolean }) {
  return (
    <section className="lkpd-clue-column">
      <h3>{title}</h3>
      {words.length ? (
        <ol className="lkpd-clue-list">
          {words.map(({ id, number, letters }) => {
            const { clue = "", evidence = "" } = entries.get(id) ?? {};
            return (
              <li key={id} className="lkpd-clue-item">
                <span className="lkpd-clue-num">{number}.</span>
                {answers ? (
                  <span>
                    <strong>{letters}</strong>
                    {clue && ` — ${clue}`}
                    {evidence && <span className="lkpd-answer-evidence">Sumber: {evidence}</span>}
                  </span>
                ) : (
                  <span>
                    {clue || "(Petunjuk belum diisi)"} <span className="lkpd-clue-len">({letters.length} huruf)</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="lkpd-clue-len">Belum ada butir.</p>
      )}
    </section>
  );
}
