import assert from "node:assert/strict";
import { test } from "node:test";
import { messageLimit, writeMessage, type Facts, type Subject } from "./message-text.ts";

const people = { student: "Ahmad Fauzi", classroom: "4A", semester: 1, teacher: "Guru Contoh", school: "SD Contoh" };
const subject = (patch: Partial<Subject> = {}): Subject => ({ name: "Matematika", score: 82, provisional: false, status: "TUNTAS", kktp: 75, below: [], ...patch });
const note = (patch: Partial<Facts["notes"][number]>) =>
  ({
    id: "n",
    studentId: "s",
    day: "2026-08-01",
    category: "POSITIF",
    dimension: null,
    level: null,
    text: "Rajin",
    shareable: true,
    version: 1,
    ...patch,
  }) as Facts["notes"][number];
const nothing: Facts = { subjects: [], notes: [], absenceLimit: 3 };

test("the summary lists attendance, grades, P5 and good notes", () => {
  const { text } = writeMessage("RINGKASAN_SEMESTER", people, {
    ...nothing,
    subjects: [subject({ provisional: true }), subject({ name: "IPAS", score: null, status: "BELUM_ADA_NILAI" })],
    attendance: { studentId: "s", days: 20, H: 18, S: 1, I: 0, A: 1, presentRate: 90 },
    notes: [note({ category: "P5", dimension: "MANDIRI", level: "BSH" }), note({ category: "P5", dimension: "MANDIRI", level: "MB" }), note({ text: "Membantu\n teman" })],
  })!;
  assert.match(text, /Hadir 18 dari 20 hari tercatat \(90%\); sakit 1, izin 0, tanpa keterangan 1\./);
  assert.match(text, /- Matematika: 82 \(sementara\)\n- IPAS: belum ada nilai/);
  assert.match(text, /- Mandiri: Berkembang Sesuai Harapan/);
  assert.doesNotMatch(text, /Mulai Berkembang/);
  assert.match(text, /- Membantu teman/);
  assert.match(text, /Guru Contoh\nSD Contoh$/);
});

test("private notes never reach a guardian", () => {
  const facts = { ...nothing, notes: [note({ category: "PERLU_BIMBINGAN", text: "Rahasia", shareable: false })] };
  assert.equal(writeMessage("PERLU_PERHATIAN", people, facts), undefined);
  assert.equal(writeMessage("RINGKASAN_SEMESTER", people, facts), undefined);
});

test("absences are only mentioned from the limit on", () => {
  const absent = (A: number) => writeMessage("PERLU_PERHATIAN", people, { ...nothing, attendance: { studentId: "s", days: 10, H: 10 - A, S: 0, I: 0, A, presentRate: 70 } });
  assert.equal(absent(2), undefined);
  assert.match(absent(3)!.text, /tanpa keterangan 3/);
});

test("remedial names the subject and the assessments below KKTP", () => {
  const { text } = writeMessage("REMEDIAL", people, {
    ...nothing,
    subjects: [subject(), subject({ name: "IPAS", score: 60, status: "PERLU_REMEDIAL", below: [{ title: "Sumatif 1", score: 55 }] })],
  })!;
  assert.match(text, /- IPAS \(nilai akhir 60, KKTP 75\)\n {2}- Sumatif 1: 55/);
  assert.doesNotMatch(text, /Matematika/);
  assert.equal(writeMessage("REMEDIAL", people, { ...nothing, subjects: [subject()] }), undefined);
});

test("a long message loses whole lines and says so", () => {
  const subjects = Array.from({ length: 40 }, (_, index) => subject({ name: `Mata pelajaran nomor ${index} dengan nama panjang` }));
  const { text, shortened } = writeMessage("RINGKASAN_SEMESTER", people, { ...nothing, subjects })!;
  assert.ok(shortened && text.length <= messageLimit);
  assert.match(text, /\(Rincian lainnya dapat Bapak\/Ibu tanyakan langsung kepada saya\.\)\n\nTerima kasih/);
});
