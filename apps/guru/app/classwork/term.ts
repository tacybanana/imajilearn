export type Semester = 1 | 2;
export type Term = { year: number; semester: Semester };

export const semesterOf = (value: unknown): Semester | undefined => (value === "1" ? 1 : value === "2" ? 2 : undefined);

/** A school year starts in July, so January to June belongs to the year before. */
export function termOf(day: string): Term {
  const [year, month] = day.split("-").map(Number) as [number, number];
  return month < 7 ? { year: year - 1, semester: 2 } : { year, semester: 1 };
}

/** School years the API accepts. */
export const yearIsValid = (year: string) => /^20\d{2}$/.test(year) || year === "2100";
