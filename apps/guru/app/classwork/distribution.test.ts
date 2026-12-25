import assert from "node:assert/strict";
import { test } from "node:test";
import { distribution } from "./distribution.ts";

const of = (kktp: number, ...scores: (number | null)[]) =>
  distribution(
    scores.map((rounded) => ({ rounded })),
    kktp,
  );
const shape = (kktp: number) => of(kktp).map(({ from, to, look }) => `${from}-${to} ${look}`);

test("ranges follow the KKTP without gaps or overlaps", () => {
  assert.deepEqual(shape(75), ["0-59 remedial", "60-74 remedial", "75-89 passed", "90-100 excellent"]);
  assert.deepEqual(shape(60), ["0-59 remedial", "60-74 passed", "75-89 passed", "90-100 excellent"]);
  assert.deepEqual(shape(90), ["0-59 remedial", "60-89 remedial", "90-100 passed"]);
  for (let kktp = 1; kktp <= 100; kktp++) {
    const ranges = of(kktp);
    ranges.slice(1).forEach((range, index) => assert.equal(range.from, ranges[index]!.to + 1));
    assert.equal(ranges.at(-1)!.to, 100);
  }
});

test("students without a grade are left out of the percentages", () => {
  assert.deepEqual(
    of(75, 40, 80, 95, null).map(({ count, percent }) => [count, percent]),
    [
      [1, 33],
      [0, 0],
      [1, 33],
      [1, 33],
    ],
  );
});
