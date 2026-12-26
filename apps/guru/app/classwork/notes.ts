import type { Schemas } from "@imajilearn/api-client";

type Note = Schemas["Note"];
export type Category = Note["category"];
export type Dimension = NonNullable<Note["dimension"]>;
export type Level = NonNullable<Note["level"]>;

export const categories: Category[] = ["POSITIF", "PERLU_BIMBINGAN", "P5"];
export const dimensions: Dimension[] = ["BERIMAN", "MANDIRI", "GOTONG_ROYONG", "BERNALAR_KRITIS", "KREATIF", "BERKEBINEKAAN"];
export const levels: Level[] = ["MB", "B", "BSH", "SB"];

export const noteLimit = 400;

export type NoteDraft = {
  studentId: string;
  day: string;
  category: Category;
  dimension: Dimension | "";
  level: Level | "";
  text: string;
  shareable: boolean;
  /** Whether the teacher decided about sharing, instead of the category. */ shareChosen: boolean;
};

/** Guidance notes always start private. For the others the box keeps what the teacher chose. */
export const withCategory = (draft: NoteDraft, category: Category): NoteDraft =>
  category === "PERLU_BIMBINGAN" ? { ...draft, category, shareable: false, shareChosen: false } : { ...draft, category, shareable: draft.shareChosen ? draft.shareable : true };

/** The text key of what is still missing. */
export function noteProblem({ studentId, category, dimension, level, text }: NoteDraft) {
  if (!studentId) return "noteValidation.student";
  if (category === "P5" && !(dimension && level)) return "noteValidation.p5";
  return text.trim() ? undefined : "noteValidation.text";
}

export function noteBody({ day, category, dimension, level, text, shareable }: NoteDraft) {
  const p5 = category === "P5";
  return { day, category, dimension: p5 ? dimension || null : null, level: p5 ? level || null : null, text: text.trim(), shareable };
}
