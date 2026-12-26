import assert from "node:assert/strict";
import { test } from "node:test";
import { readCode, showCode } from "./room-code.ts";

test("a class code is read however it is typed", () => {
  for (const typed of ["K7QM3P", " k7q-m3p ", "K7Q M3P"]) assert.equal(readCode(typed), "K7QM3P");
  for (const typed of ["", "K7QM3", "K7QM3PP", "K7QM30", "K7QM3I"]) assert.equal(readCode(typed), undefined);
  assert.equal(showCode("K7QM3P"), "K7Q-M3P");
});
