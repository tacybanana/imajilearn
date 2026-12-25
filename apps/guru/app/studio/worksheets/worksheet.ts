import type { Schemas } from "@imajilearn/api-client";

export type Worksheet = Schemas["DocumentWorksheet"];
export type Body = Worksheet["body"];
export type Type = Body["type"];
export type Template = Exclude<Body["template"], "">;
export type Section<K extends Type> = NonNullable<Body[K]>;
export type Grid = Schemas["CrosswordGrid"];
export type Panel = Section<"foldable">["panels"][number];

/** Printed words stay Indonesian, whatever language the screen uses. */
export const typeNames: Record<Type, string> = {
  crossword: "Teka-Teki Silang",
  foldable: "Lipat-lipatan",
  matching: "Menjodohkan",
  labeling: "Melabeli Gambar",
  observation: "Pengamatan Terstruktur",
};
export const templateNames: Record<Template, string> = { flap3: "3 Flap", flap4: "4 Flap", accordion: "Buku Lipat Zig-Zag", flipBook: "Flip-Book Bertingkat" };
export const types = Object.keys(typeNames) as Type[];
export const templates = Object.keys(templateNames) as Template[];

/** How many items a sheet can have, and how many it starts with. */
export const counts: Record<Exclude<Type, "foldable">, { min: number; max: number; usual: number }> = {
  crossword: { min: 5, max: 15, usual: 10 },
  matching: { min: 4, max: 10, usual: 6 },
  labeling: { min: 3, max: 8, usual: 5 },
  observation: { min: 2, max: 5, usual: 3 },
};
export const panelCounts: Record<Template, { min: number; max: number; usual: number }> = {
  flap3: { min: 3, max: 3, usual: 3 },
  flap4: { min: 4, max: 4, usual: 4 },
  accordion: { min: 4, max: 6, usual: 4 },
  flipBook: { min: 2, max: 4, usual: 4 },
};

/** What fits on paper, in characters. The server refuses anything longer. */
export const limits = {
  instruction: 300,
  notes: 500,
  words: 30,
  panels: {
    flap3: { frontTitle: 40, frontPrompt: 80, insideTitle: 40, insideText: 220, answer: 220 },
    flap4: { frontTitle: 40, frontPrompt: 80, insideTitle: 40, insideText: 180, answer: 180 },
    accordion: { frontTitle: 40, frontPrompt: 60, insideTitle: 40, insideText: 160, answer: 160 },
    flipBook: { frontTitle: 40, frontPrompt: 60, insideTitle: 40, insideText: 140, answer: 160 },
  },
  assembly: { min: 1, max: 6, length: 160 },
  guide: { min: 0, max: 4, length: 160 },
  left: 80,
  right: 120,
  labelAnswer: 40,
  labelClue: 120,
  pictureTitle: 80,
  pictureCaption: 200,
  objective: 200,
  supplies: { min: 0, max: 8, length: 80 },
  steps: { min: 1, max: 8, length: 160 },
  columns: { min: 2, max: 5, length: 40 },
  rows: { min: 3, max: 8 },
  cell: 80,
  prompt: 200,
  promptAnswer: 300,
};

export const isTemplate = (value: string): value is Template => value in templateNames;

/** Answers for the youngest are short. */
export const wordLength = (grade: number) => (grade <= 2 ? [3, 8] : grade <= 4 ? [4, 10] : [4, 14]) as [number, number];

export type Problem = { key: string; values?: Record<string, number> };
/** Problems by the path of their field, for example `pairs.0.left`. */
export type Problems = Record<string, Problem | undefined>;

/** Looks for everything that would not fit on the printed sheet, so that a teacher sees it while typing. */
export function problemsOf(body: Body): Problems {
  const found: Problems = {};
  const text = (path: string, value: string, max: number, required = false) => {
    const { length } = [...value.trim()];
    if (required && !length) found[path] = { key: "studio.fieldRequired" };
    if (length > max) found[path] = { key: "studio.fieldTooLong", values: { count: max } };
  };
  const list = (path: string, values: string[], max: number) => values.forEach((value, i) => text(`${path}.${i}`, value, max, true));
  const once = (path: (i: number) => string, values: string[]) => {
    const seen = new Map<string, number>();
    values.forEach((value, i) => {
      const key = value.trim().toLowerCase().replace(/\s+/g, " ");
      if (key && seen.has(key)) found[path(i)] = { key: "studio.fieldRepeated", values: { count: seen.get(key)! + 1 } };
      else seen.set(key, i);
    });
  };
  text("instruction", body.instruction, limits.instruction);
  text("notes", body.notes, limits.notes);
  const { crossword, foldable, matching, labeling, observation } = body;
  crossword?.entries.forEach(({ answer }, i) => text(`entries.${i}.answer`, answer, 40, true));
  if (foldable && isTemplate(body.template)) {
    const most = limits.panels[body.template];
    foldable.panels.forEach((panel, i) => panelFields.forEach((field) => text(`panels.${i}.${field}`, panel[field], most[field], field === "frontTitle")));
    list("steps", foldable.steps, limits.assembly.length);
    list("questions", foldable.questions, limits.guide.length);
    list("rubric", foldable.rubric, limits.guide.length);
  }
  if (matching) {
    matching.pairs.forEach(({ left, right }, i) => {
      text(`pairs.${i}.left`, left, limits.left, true);
      text(`pairs.${i}.right`, right, limits.right, true);
    });
    for (const side of ["left", "right"] as const) {
      once(
        (i) => `pairs.${i}.${side}`,
        matching.pairs.map((pair) => pair[side]),
      );
    }
  }
  if (labeling) {
    text("title", labeling.title, limits.pictureTitle);
    text("caption", labeling.caption, limits.pictureCaption);
    labeling.labels.forEach(({ answer, clue }, i) => {
      text(`labels.${i}.answer`, answer, limits.labelAnswer, true);
      text(`labels.${i}.clue`, clue, limits.labelClue);
    });
    once(
      (i) => `labels.${i}.answer`,
      labeling.labels.map(({ answer }) => answer),
    );
  }
  if (observation) {
    text("objective", observation.objective, limits.objective, true);
    list("supplies", observation.supplies, limits.supplies.length);
    list("steps", observation.steps, limits.steps.length);
    list("columns", observation.columns, limits.columns.length);
    observation.examples.forEach((row, i) => row.forEach((cell, n) => text(`examples.${i}.${n}`, cell, limits.cell)));
    if (observation.examples.length > observation.rows) found.examples = { key: "studio.tooManyExamples" };
    observation.questions.forEach(({ prompt, answer }, i) => {
      text(`questions.${i}.prompt`, prompt, limits.prompt, true);
      text(`questions.${i}.answer`, answer, limits.promptAnswer);
    });
  }
  return found;
}

export const panelFields = ["frontTitle", "frontPrompt", "insideTitle", "insideText", "answer"] as const;

/** Whether AI, or a teacher after it, has filled the sheet. */
export const isWritten = (body: Body) => Boolean(body[body.type]);

/**
 * The items in an order that gives nothing away. IDs are random, so their order is too, and it stays the same while a teacher
 * edits the texts and on every print.
 */
export function shuffled<T extends { id: string }>(items: T[]) {
  const order = [...items].sort((a, b) => (a.id < b.id ? -1 : 1));
  return order.length > 1 && order.every((item, i) => item === items[i]) ? [...order.slice(1), order[0]!] : order;
}

export const letter = (index: number) => String.fromCharCode(65 + index);
