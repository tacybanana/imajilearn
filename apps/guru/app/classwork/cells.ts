import type { Schemas } from "@imajilearn/api-client";

export type Book = Schemas["Gradebook"];
export type Assessment = Schemas["Assessment"];
export type Kind = Assessment["kind"];
/** What someone typed into one cell, before it is known to be a number. */
export type Cell = { score: string; remedial: string; excused: boolean };
/** Cells that differ from what is saved, by assessment and then by student. */
export type Drafts = Record<string, Record<string, Cell>>;

export const kinds: Kind[] = ["FORMATIF", "TUGAS_LKPD", "SUMATIF_LM", "PTS", "PAS"];
export const maxScoreLimit = 1000;
export const remediable = (kind: Kind) => kind === "SUMATIF_LM" || kind === "PTS" || kind === "PAS";

const numeral = /^\d{1,4}([.,]\d{1,2})?$/;
const numberOf = (typed: string) => (typed.trim() ? Number(typed.trim().replace(",", ".")) : null);

export function savedCell(book: Book, assessmentId: string, studentId: string): Cell {
  const cell = book.grades.find((grade) => grade.studentId === studentId)?.cells[assessmentId];
  return { score: String(cell?.score ?? ""), remedial: String(cell?.remedial ?? ""), excused: cell?.excused ?? false };
}

const same = (a: Cell, b: Cell) => a.excused === b.excused && numberOf(a.score) === numberOf(b.score) && numberOf(a.remedial) === numberOf(b.remedial);

/** Drops drafts that match the saved scores, and those of a column or student that no longer exists. */
export function changedOnly(book: Book, drafts: Drafts): Drafts {
  const columns = book.assessments.flatMap(({ id }) => {
    const cells = book.students.flatMap((student) => {
      const cell = drafts[id]?.[student.id];
      return cell && !same(cell, savedCell(book, id, student.id)) ? [[student.id, cell] as const] : [];
    });
    return cells.length ? [[id, Object.fromEntries(cells)] as const] : [];
  });
  return Object.fromEntries(columns);
}

export type CellProblem = { reason: "originalRequired" | "scoreMax" | "scoreFormat"; type?: "score" | "remedialScore" };

export function cellProblem(cell: Cell, maxScore: number): CellProblem | undefined {
  if (cell.excused) return undefined;
  if (!cell.score.trim() && cell.remedial.trim()) return { reason: "originalRequired" };
  for (const [typed, type] of [
    [cell.score, "score"],
    [cell.remedial, "remedialScore"],
  ] as const) {
    if (!typed.trim()) continue;
    if (!numeral.test(typed.trim())) return { reason: "scoreFormat", type };
    if (numberOf(typed)! > maxScore) return { reason: "scoreMax", type };
  }
  return undefined;
}

/** The whole column as the API takes it. A cell with a problem goes out as it was saved. */
export function columnOf(book: Book, drafts: Drafts, { id, maxScore }: Assessment): Schemas["ScoreEntry"][] {
  return book.students.map((student) => {
    const typed = drafts[id]?.[student.id];
    const cell = typed && !cellProblem(typed, maxScore) ? typed : savedCell(book, id, student.id);
    return { studentId: student.id, excused: cell.excused, score: cell.excused ? null : numberOf(cell.score), remedial: cell.excused ? null : numberOf(cell.remedial) };
  });
}

export function readDrafts(key: string): Drafts {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "{}") as Drafts | null) ?? {};
  } catch {
    return {};
  }
}

export function writeDrafts(key: string, drafts: Drafts) {
  try {
    if (Object.keys(drafts).length) localStorage.setItem(key, JSON.stringify(drafts));
    else localStorage.removeItem(key);
  } catch {
    // Storage is full or switched off. The scores on screen are still there to save.
  }
}

export type SettingsDraft = { kktp: string; enrichmentMin: string; remedialCapped: boolean; weights: Record<Kind, string> };

export const settingsDraft = ({ kktp, enrichmentMin, remedialCapped, weights }: Schemas["Settings"]): SettingsDraft => ({
  kktp: String(kktp),
  enrichmentMin: String(enrichmentMin ?? ""),
  remedialCapped,
  weights: Object.fromEntries(kinds.map((kind) => [kind, String(weights[kind])])) as SettingsDraft["weights"],
});

const whole = (typed: string, min: number) => (/^\d{1,3}$/.test(typed) && Number(typed) >= min && Number(typed) <= 100 ? Number(typed) : undefined);

export const totalWeight = ({ weights }: SettingsDraft) => kinds.reduce((sum, kind) => sum + (Number(weights[kind]) || 0), 0);

/** Settings that are complete enough to compute with, or nothing while someone is still typing. */
export function settingsOf(draft: SettingsDraft): Schemas["Settings"] | undefined {
  const kktp = whole(draft.kktp, 1);
  const enrichmentMin = draft.enrichmentMin ? whole(draft.enrichmentMin, 1) : null;
  if (kktp === undefined || enrichmentMin === undefined || totalWeight(draft) !== 100) return undefined;
  if (kinds.some((kind) => whole(draft.weights[kind], 0) === undefined)) return undefined;
  const weights = Object.fromEntries(kinds.map((kind) => [kind, Number(draft.weights[kind])])) as Schemas["Weights"];
  return { kktp, enrichmentMin, remedialCapped: draft.remedialCapped, weights };
}
