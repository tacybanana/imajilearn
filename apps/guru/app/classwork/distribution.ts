import type { Schemas } from "@imajilearn/api-client";

export type Range = { from: number; to: number; look: "remedial" | "passed" | "excellent"; count: number; percent: number };

/** Final grades counted per range. One border always falls on the KKTP, and the others move out of its way. */
export function distribution(grades: Pick<Schemas["StudentGrade"], "rounded">[], kktp: number): Range[] {
  const starts = kktp <= 60 ? [0, kktp, 75, 90] : kktp >= 90 ? [0, 60, kktp] : [0, 60, kktp, 90];
  const scores = grades.flatMap(({ rounded }) => rounded ?? []);
  return starts.map((from, index) => {
    const to = (starts[index + 1] ?? 101) - 1;
    const count = scores.filter((score) => score >= from && score <= to).length;
    return {
      from,
      to,
      look: from < kktp ? "remedial" : from > kktp && from === 90 ? "excellent" : "passed",
      count,
      percent: scores.length ? Math.round((count / scores.length) * 100) : 0,
    };
  });
}
