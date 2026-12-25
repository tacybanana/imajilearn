import type { Schemas } from "@imajilearn/api-client";

export type Exam = Schemas["DocumentExam"];
export type Question = Schemas["ExamQuestion"];
export type Form = Question["form"];
export type Part = "questions" | "blueprint" | "answers";

/** Printed words stay Indonesian, whatever language the screen uses. */
export const paperNames: Record<string, string> = { daily: "Ulangan Harian", midterm: "PTS / UTS", final: "PAS / UAS", remedial: "Remedial" };
export const formNames: Record<Form, string> = { multipleChoice: "Pilihan ganda", shortAnswer: "Isian singkat", essay: "Uraian" };
export const difficultyNames = { easy: "Mudah", medium: "Sedang", hard: "Sulit" };
export const levelNames = { C1: "Mengingat", C2: "Memahami", C3: "Menerapkan", C4: "Menganalisis" };
export const forms = Object.keys(formNames) as Form[];

export const letter = (index: number) => String.fromCharCode(65 + index);

type Texts = Pick<Question, "prompt" | "answer" | "explanation" | "rubric" | "topic" | "outcome" | "indicator" | "options">;

export const isBlank = ({ prompt, answer, explanation, rubric, topic, outcome, indicator, options }: Texts) =>
  ![prompt, answer, explanation, rubric, topic, outcome, indicator, ...options].some((text) => text.trim());

/** Questions count from one again within each form. */
export function numbered(questions: Question[]) {
  const counts: Partial<Record<Form, number>> = {};
  return questions.map((question) => ({ ...question, number: (counts[question.form] = (counts[question.form] ?? 0) + 1) }));
}

/** Whether a part has everything a printed copy needs. */
export function isPrintable({ header, questions }: Pick<Exam["body"], "header" | "questions">, part: Part) {
  const filled = (...texts: string[]) => texts.every((text) => text.trim());
  return (
    filled(header.school, header.subject, header.grade, header.semester) &&
    Number(header.minutes) > 0 &&
    questions.every((q) => {
      if (!filled(q.prompt)) return false;
      if (part === "questions") return filled(...q.options);
      if (part === "blueprint") return filled(q.topic, q.outcome, q.indicator);
      return filled(q.answer, q.explanation) && (q.form !== "essay" || filled(q.rubric));
    })
  );
}

export const gradeOf = (score: number, maximum: number) => (maximum > 0 ? Math.round((score / maximum) * 100) : 0);
