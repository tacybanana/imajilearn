import assert from "node:assert/strict";
import { test } from "node:test";
import { phaseOf, problemOf, type Body } from "./plan.ts";

const plan: Body = {
  semester: 1,
  periods: 2,
  minutes: 35,
  meetings: 1,
  attachments: [],
  year: 2026,
  school: "",
  teacher: "",
  content: {
    topic: "",
    outcome: "Capaian",
    objectives: ["Tujuan"],
    dimensions: ["KOLABORASI"],
    questions: ["Mengapa?"],
    opening: ["Salam"],
    support: ["Bimbing"],
    regular: ["Kerjakan"],
    enrichment: ["Dalami"],
    closing: ["Refleksi"],
    formative: "Tanya jawab",
    summative: "Tes",
    rubric: "",
    reflection: "",
    notes: "",
  },
};

test("a plan says what is still missing", () => {
  assert.equal(problemOf(plan), "");
  assert.equal(problemOf({ ...plan, content: undefined }), "");
  assert.equal(problemOf({ ...plan, minutes: 20 }), "studio.invalidLessonTiming");
  assert.equal(problemOf({ ...plan, periods: Number.NaN }), "studio.invalidLessonTiming");
  const without = (patch: Partial<NonNullable<Body["content"]>>) => problemOf({ ...plan, content: { ...plan.content!, ...patch } });
  assert.equal(without({ outcome: " " }), "studio.lessonOutcomeRequired");
  assert.equal(without({ enrichment: ["", " "] }), "studio.lessonStepsRequired");
  assert.equal(without({ dimensions: [] }), "studio.lessonDimensionsRequired");
});

test("two classes share a phase", () => {
  assert.equal([1, 2, 3, 4, 5, 6].map(phaseOf).join(""), "AABBCC");
});
