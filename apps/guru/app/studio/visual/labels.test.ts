import assert from "node:assert/strict";
import { test } from "node:test";
import { placeLabels } from "./labels.ts";

const item = (x: number, y: number, side: "left" | "right", hidden = false) => ({ spot: { x, y, hidden }, pin: { side }, width: 100 });

test("labels never cover each other and stay on the stage", () => {
  const labels = placeLabels([item(300, 200, "right"), item(310, 205, "right"), item(320, 210, "right"), item(280, 900, "left"), item(0, 0, "left", true)], 900, 480);
  const tops = labels.slice(0, 3).map((label) => label!.top);
  assert.deepEqual(tops, [200, 247, 294]);
  assert.equal(labels[3]!.top, 480 - 82);
  assert.equal(labels[4], undefined);
  for (const label of labels.slice(0, 4)) assert.ok(label!.left >= 24 && label!.left + 100 <= 900 - 24);
});

test("a full column on a phone moves up instead of running out", () => {
  const labels = placeLabels(
    [1, 2, 3, 4, 5].map((n) => item(200, 300 + n, "right")),
    340,
    335,
  );
  assert.equal(labels[4]!.top, 335 - 82);
  assert.equal(labels[0]!.top, 335 - 82 - 44 * 4);
});
