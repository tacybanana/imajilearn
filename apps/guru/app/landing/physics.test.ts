import assert from "node:assert/strict";
import { test } from "node:test";
import { repulsion, spring } from "./physics.ts";

test("a spring settles on its target", () => {
  let [position, velocity] = [0, 0];
  for (let i = 0; i < 1200; i++) [position, velocity] = spring(position, velocity, 10, 75, 8);
  assert.ok(Math.abs(position - 10) < 0.01 && Math.abs(velocity) < 0.01);
});

test("the pointer pushes characters away without moving the one under it", () => {
  assert.deepEqual(repulsion(0, 0, 100), [0, 0]);
  assert.deepEqual(repulsion(100, 0, 100), [0, 0]);
  const [x, y] = repulsion(50, 0, 100);
  assert.ok(x > 0.99 && y === 0);
});
