import assert from "node:assert/strict";
import { test } from "node:test";
import { pagesOf, pageText, splitChoice } from "./pages.ts";

test("pages read as ranges", () => {
  assert.equal(pageText([1, 2, 3, 7, 9, 10]), "1 - 3, 7, 9 - 10");
  assert.equal(pageText([]), "");
  assert.deepEqual(
    pagesOf([
      { first: 3, last: 4 },
      { first: 1, last: 3 },
    ]),
    [1, 2, 3, 4],
  );
});

test("a choice splits into whole sections and loose pages", () => {
  const sections = [
    { first: 1, last: 2 },
    { first: 3, last: 5 },
    { first: 6, last: 6 },
  ];
  const { picked, rest } = splitChoice(sections, [1, 2, 4, 6]);
  assert.deepEqual(picked, [sections[0], sections[2]]);
  assert.deepEqual(rest, [{ first: 4, last: 4 }]);
});
