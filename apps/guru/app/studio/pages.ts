export type Range = { first: number; last: number };

export const pagesOf = (ranges: Range[]) =>
  [...new Set(ranges.flatMap(({ first, last }) => Array.from({ length: last - first + 1 }, (_, index) => first + index)))].sort((a, b) => a - b);

/** 1, 2, 3, 7 becomes 1-3 and 7-7. */
export function rangesOf(pages: number[]): Range[] {
  const ranges: Range[] = [];
  for (const page of pages) {
    const last = ranges.at(-1);
    if (last?.last === page - 1) last.last = page;
    else ranges.push({ first: page, last: page });
  }
  return ranges;
}

/** "1 - 3, 7" */
export const pageText = (pages: number[]) =>
  rangesOf(pages)
    .map(({ first, last }) => (first === last ? first : `${first} - ${last}`))
    .join(", ");

/** The picked sections, and what remains of the choice outside of them. */
export function splitChoice<T extends Range>(sections: T[], pages: number[]) {
  const chosen = new Set(pages);
  const picked = sections.filter((section) => pagesOf([section]).every((page) => chosen.has(page)));
  const covered = new Set(pagesOf(picked));
  return { picked, rest: rangesOf(pages.filter((page) => !covered.has(page))) };
}
