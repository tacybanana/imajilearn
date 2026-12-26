import type { Schemas } from "@imajilearn/api-client";

export type Plan = Schemas["DocumentLessonPlan"];
export type Body = Plan["body"];
export type Content = NonNullable<Body["content"]>;
export type Attachment = Body["attachments"][number];
export type Paper = { id: string; title: string };

export const attachmentLimit = 3;

/** What fits, in the number of items and in characters. The server refuses anything else. */
export const limits = {
  topic: 120,
  outcome: 600,
  objectives: { min: 1, max: 5, length: 200 },
  dimensions: 3,
  questions: { min: 1, max: 4, length: 200 },
  steps: { min: 1, max: 8, length: 300 },
  assessment: 400,
  rubric: 600,
  reflection: 400,
  notes: 600,
};

export const times = [
  { field: "periods", label: "studio.periodCount", min: 1, max: 12 },
  { field: "minutes", label: "studio.minutesPerPeriod", min: 30, max: 45 },
  { field: "meetings", label: "studio.meetings", min: 1, max: 4 },
] as const;
export type Time = Record<(typeof times)[number]["field"], number>;

/** The official wording of the eight dimensions. It is printed, so it stays Indonesian. */
export const dimensionNames: Record<string, string> = {
  KEIMANAN: "Keimanan dan Ketakwaan terhadap Tuhan YME",
  KEWARGAAN: "Kewargaan",
  PENALARAN_KRITIS: "Penalaran Kritis",
  KREATIVITAS: "Kreativitas",
  KOLABORASI: "Kolaborasi",
  KEMANDIRIAN: "Kemandirian",
  KESEHATAN: "Kesehatan",
  KOMUNIKASI: "Komunikasi",
};

/** Classes 1 and 2 are phase A, 3 and 4 phase B, 5 and 6 phase C. */
export const phaseOf = (grade: number) => "AABBCC"[grade - 1] ?? "";

export const stepLists = ["opening", "support", "regular", "enrichment", "closing"] as const;

const filled = (list: string[]) => list.some((item) => item.trim());

/** Names the text that explains why a plan cannot be saved yet. */
export function problemOf({ content, ...time }: Body) {
  if (times.some(({ field, min, max }) => !Number.isInteger(time[field]) || time[field] < min || time[field] > max)) return "studio.invalidLessonTiming";
  if (!content) return "";
  if (!content.outcome.trim()) return "studio.lessonOutcomeRequired";
  if (!filled(content.objectives)) return "studio.lessonObjectivesRequired";
  if (!content.dimensions.length) return "studio.lessonDimensionsRequired";
  if (!filled(content.questions)) return "studio.lessonPromptsRequired";
  if (!stepLists.every((name) => filled(content[name]))) return "studio.lessonStepsRequired";
  if (!content.formative.trim() || !content.summative.trim()) return "studio.lessonAssessmentsRequired";
  return "";
}
