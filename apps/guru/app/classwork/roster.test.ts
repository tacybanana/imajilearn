import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRoster } from "./roster.ts";

const problems = (text: string, taken: number[] = []) => parseRoster(text, taken).rows.map((row) => row.problem?.reason);

test("spreadsheet rows with a heading", () => {
  const { rows, ready } = parseRoster("No\tNama\tNISN\n1\tAhmad  Fauzi\t0123456789\n2\tBunga Citra\t", []);
  assert.equal(rows.length, 2);
  assert.deepEqual(ready, [
    { rollNumber: 1, name: "Ahmad Fauzi", nisn: "0123456789" },
    { rollNumber: 2, name: "Bunga Citra", nisn: null },
  ]);
});

test("CSV keeps a comma inside quotes, and semicolons work too", () => {
  assert.deepEqual(parseRoster('7,"Putri, Ayu ""Ay"""', []).ready, [{ rollNumber: 7, name: 'Putri, Ayu "Ay"', nisn: null }]);
  assert.deepEqual(parseRoster("8;Dewi;0123456789", []).ready, [{ rollNumber: 8, name: "Dewi", nisn: "0123456789" }]);
});

test("a list of names fills the free roll numbers", () => {
  const { ready } = parseRoster("Ani\r\nBudi\rCici,0123456789", [1, 3]);
  assert.deepEqual(
    ready.map((student) => student.rollNumber),
    [2, 4, 5],
  );
  assert.equal(ready[2]!.nisn, "0123456789");
});

test("a name that is itself a heading word is only skipped on the first line", () => {
  assert.equal(parseRoster("Ani\nNama", []).ready.length, 2);
});

test("each bad row says why", () => {
  assert.deepEqual(problems("1,Ani\n2,Budi\n2,Cici\n61,Dewi\nx,Eka\n5,\n6,Fani,123", [1]), [
    "rollTaken",
    undefined,
    "rollDuplicate",
    "rollRange",
    "rollRange",
    "studentNameRequired",
    "nisnInvalid",
  ]);
  assert.deepEqual(problems("a".repeat(81)), ["studentNameInvalid"]);
});

test("a full class takes no more students", () => {
  const taken = Array.from({ length: 59 }, (_, index) => index + 1);
  assert.deepEqual(problems("Ani\nBudi", taken), [undefined, "studentLimit"]);
});
