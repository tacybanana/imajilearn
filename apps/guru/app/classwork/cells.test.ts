import assert from "node:assert/strict";
import { test } from "node:test";
import { cellProblem, changedOnly, columnOf, settingsDraft, settingsOf, type Book, type Cell } from "./cells.ts";

const cell = (score: string, remedial = "", excused = false): Cell => ({ score, remedial, excused });
const saved = (score: number | null) => ({ score, remedial: null, excused: false, effective: null, rounded: null });
const column = { id: "a", kind: "SUMATIF_LM", title: "S1", objective: "", maxScore: 100, day: "2026-08-01", version: 1 } as const;
const book = {
  assessments: [column],
  students: [{ id: "x" }, { id: "y" }],
  grades: [
    { studentId: "x", cells: { a: saved(80) } },
    { studentId: "y", cells: { a: saved(null) } },
  ],
} as unknown as Book;

test("scores take a comma or a point, at most two decimals", () => {
  assert.equal(cellProblem(cell("87,5"), 100), undefined);
  assert.equal(cellProblem(cell("87.25", "90"), 100), undefined);
  assert.deepEqual(cellProblem(cell("87.255"), 100), { reason: "scoreFormat", type: "score" });
  assert.deepEqual(cellProblem(cell("-1"), 100), { reason: "scoreFormat", type: "score" });
  assert.deepEqual(cellProblem(cell("80", "101"), 100), { reason: "scoreMax", type: "remedialScore" });
  assert.deepEqual(cellProblem(cell("", "90"), 100), { reason: "originalRequired" });
  assert.equal(cellProblem(cell("", "", true), 100), undefined);
});

test("only real changes count as drafts", () => {
  assert.deepEqual(changedOnly(book, { a: { x: cell("80,0"), y: cell("") } }), {});
  assert.deepEqual(changedOnly(book, { a: { x: cell("81"), gone: cell("5") }, removed: { x: cell("1") } }), { a: { x: cell("81") } });
});

test("a column goes out whole, and a broken cell keeps its saved score", () => {
  assert.deepEqual(columnOf(book, { a: { x: cell("abc"), y: cell("70,5") } }, column), [
    { studentId: "x", score: 80, remedial: null, excused: false },
    { studentId: "y", score: 70.5, remedial: null, excused: false },
  ]);
  assert.deepEqual(columnOf(book, { a: { x: cell("", "", true) } }, column)[0], { studentId: "x", score: null, remedial: null, excused: true });
});

test("settings count only when they are complete", () => {
  const draft = settingsDraft({ kktp: 75, enrichmentMin: 90, remedialCapped: true, weights: { FORMATIF: 0, TUGAS_LKPD: 30, SUMATIF_LM: 40, PTS: 15, PAS: 15 } });
  assert.equal(settingsOf(draft)?.weights.SUMATIF_LM, 40);
  assert.equal(settingsOf({ ...draft, enrichmentMin: "" })?.enrichmentMin, null);
  assert.equal(settingsOf({ ...draft, kktp: "0" }), undefined);
  assert.equal(settingsOf({ ...draft, weights: { ...draft.weights, PAS: "16" } }), undefined);
  assert.equal(settingsOf({ ...draft, weights: { ...draft.weights, PAS: "15.0" } }), undefined);
});
