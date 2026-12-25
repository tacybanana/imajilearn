import assert from "node:assert/strict";
import { test } from "node:test";
import { edgeCount, facesOf, factsOf, shapes } from "./shape-catalog.ts";

test("solids obey Euler, and their facts are counted from the model", () => {
  for (const [id, shape] of Object.entries(shapes)) {
    if (!shape.corners || !shape.solid) continue;
    assert.equal(shape.corners.length - edgeCount(shape) + facesOf(shape).length, 2, id);
  }
  assert.deepEqual(
    factsOf("cube").map(({ info }) => info),
    ["Kubus memiliki 6 sisi datar.", "Kubus memiliki 12 rusuk, tempat dua sisi bertemu.", "Kubus memiliki 8 titik sudut."],
  );
  assert.equal(factsOf("triangle")[0]!.info, "Segitiga memiliki 3 sisi.");
  assert.deepEqual(
    factsOf("cone").map(({ label }) => label),
    ["Selimut", "Alas", "Puncak"],
  );
});
