import assert from "node:assert/strict";
import { test } from "node:test";
import { divide, groupsOfSize } from "./draw.ts";

const students = Array.from({ length: 10 }, (_, index) => ({ id: String(index) }));
const ids = (groups: { id: string }[][]) => groups.map((group) => group.map(({ id }) => id));

test("everyone lands in one group, and sizes differ by one at most", () => {
  for (const scores of [undefined, new Map([["3", 80]])]) {
    const groups = divide(students, 4, 7, scores);
    assert.deepEqual(
      groups
        .flat()
        .map(({ id }) => id)
        .sort(),
      students.map(({ id }) => id),
    );
    const sizes = groups.map((group) => group.length);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
  }
});

test("the same seed gives the same groups", () => {
  assert.deepEqual(ids(divide(students, 3, 42)), ids(divide(students, 3, 42)));
  assert.notDeepEqual(ids(divide(students, 3, 42)), ids(divide(students, 3, 43)));
});

test("balanced groups share the strong and the weak", () => {
  const scores = new Map(students.slice(0, 8).map(({ id }, index) => [id, 100 - index * 10]));
  const sums = divide(students.slice(0, 8), 4, 1, scores).map((group) => group.reduce((sum, { id }) => sum + scores.get(id)!, 0));
  assert.deepEqual(sums, [130, 130, 130, 130]);
});

test("never more groups than students", () => {
  assert.equal(divide(students.slice(0, 3), 12, 1).length, 3);
  assert.equal(groupsOfSize(30, 4), 8);
  assert.equal(groupsOfSize(3, 4), 2);
  assert.equal(groupsOfSize(60, 2), 12);
});
