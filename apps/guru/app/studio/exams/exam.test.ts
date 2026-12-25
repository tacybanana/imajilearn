import assert from "node:assert/strict";
import { test } from "node:test";
import { gradeOf, isBlank, isPrintable, numbered, type Question } from "./exam.ts";

const question = (more: Partial<Question>): Question => ({
  id: "a",
  form: "essay",
  difficulty: "easy",
  prompt: "",
  options: [],
  answer: "",
  explanation: "",
  rubric: "",
  topic: "",
  outcome: "",
  indicator: "",
  level: "C1",
  score: 10,
  ...more,
});
const header = { school: "SD Contoh", district: "", subject: "IPAS", grade: "4", semester: "1", minutes: "60" };

test("questions count per form, and an option alone makes a question no longer blank", () => {
  const list = numbered([question({ form: "multipleChoice" }), question({ form: "multipleChoice" }), question({})]);
  assert.deepEqual(
    list.map(({ number }) => number),
    [1, 2, 1],
  );
  assert.equal(isBlank(question({ options: ["", "  "] })), true);
  assert.equal(isBlank(question({ options: ["", "Air"] })), false);
});

test("each part of a paper asks for its own fields", () => {
  const essay = question({ prompt: "Jelaskan!", answer: "Air menguap", explanation: "Panas" });
  assert.equal(isPrintable({ header, questions: [essay] }, "questions"), true);
  assert.equal(isPrintable({ header, questions: [essay] }, "blueprint"), false);
  assert.equal(isPrintable({ header, questions: [essay] }, "answers"), false, "an essay needs its rubric");
  assert.equal(isPrintable({ header, questions: [{ ...essay, rubric: "Skor 10" }] }, "answers"), true);
  assert.equal(isPrintable({ header: { ...header, minutes: "0" }, questions: [essay] }, "questions"), false);
  assert.equal(gradeOf(7.5, 30), 25);
  assert.equal(gradeOf(3, 0), 0);
});
