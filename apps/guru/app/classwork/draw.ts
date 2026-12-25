export const groupSizes = Array.from({ length: 11 }, (_, index) => index + 2);

export const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** mulberry32. The same seed gives the same groups, so a render can compute them again. */
function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Fisher-Yates on a copy. */
function shuffle<T>(items: T[], random: () => number) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** How many groups come closest to a size, between 2 and 12. */
export const groupsOfSize = (students: number, size: number) => Math.min(12, Math.max(2, Math.round(students / size)));

/**
 * Splits students into groups, never more groups than students. With scores the strongest are dealt out like a snake
 * (1 2 3, 3 2 1, …) so that every group gets a mix. Students without a score are dealt last, at random.
 */
export function divide<T extends { id: string }>(students: T[], count: number, seed: number, scores?: Map<string, number>): T[][] {
  const random = randomFrom(seed);
  const groups = Array.from({ length: Math.min(count, students.length) }, (): T[] => []);
  const mixed = shuffle(students, random);
  if (!scores) {
    mixed.forEach((student, index) => groups[index % groups.length]!.push(student));
    return groups;
  }
  const scoreOf = ({ id }: T) => scores.get(id) ?? -1;
  // The sort is stable, so equal scores keep their shuffled order.
  mixed
    .sort((a, b) => scoreOf(b) - scoreOf(a))
    .forEach((student, index) => {
      const at = index % groups.length;
      const backwards = Math.floor(index / groups.length) % 2 === 1;
      groups[backwards ? groups.length - 1 - at : at]!.push(student);
    });
  // Shuffled once more, or the order of names on the projector would give the scores away.
  return groups.map((members) => shuffle(members, random));
}
