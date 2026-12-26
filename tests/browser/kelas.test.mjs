import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { viewports } from "./browser.mjs";
import { inspect, startStack } from "./stack.mjs";

let stack, base, guru, page;

const local = new Date(Date.now() + 7 * 3600_000);
// The timetable has no Sunday, so a run on Sunday teaches the day before.
if (local.getUTCDay() === 0) local.setUTCDate(local.getUTCDate() - 1);
const day = local.toISOString().slice(0, 10);
const weekday = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][local.getUTCDay()];

before(async () => {
  stack = await startStack({ apps: ["guru"], env: { PAYMENTS: "simulation" } });
  base = stack.url("guru");
  guru = await stack.signUp("guru", "Ratna Uji", "ratna@example.test");
  const invoice = await guru.request("POST", "/plan/invoices");
  await guru.request("POST", `/invoices/${invoice.id}/simulated-payment`);
  page = guru.page;
});
after(() => stack?.stop());

// Every step builds on the records of the ones before it.
let exam;
const emptyExam = {
  type: "daily",
  semester: 1,
  minutes: 60,
  difficulty: "mixed",
  summary: "Pecahan senilai punya nilai yang sama.",
  questions: [],
  counts: { multipleChoice: 4, shortAnswer: 1, essay: 0 },
  header: { school: "", district: "", subject: "", grade: "", semester: "", minutes: "" },
};
let broken = false;
const step = (name, run) =>
  test(name, async (t) => {
    if (broken) return t.skip("an earlier step failed");
    broken = true;
    await run();
    broken = false;
  });

const button = (name, exact = true) => page.getByRole("button", { name, exact });
const dialog = () => page.locator("dialog[open]");
const toast = (text) => page.getByRole("status").filter({ hasText: text }).waitFor();
/** Text keys show up as they are when a translation is missing. */
const translated = async () => assert.doesNotMatch(await page.locator("body").innerText(), /\b(class|print|kind|gradeStatus|weekday|logStatus|home)\.[\w]+/);

step("a teacher sets up a class and imports its students", async () => {
  await page.goto(`${base}/kelas`);
  await button("Tambah kelas pertama", false).or(button("Tambah kelas")).first().click();
  await page.getByLabel("Nama kelas").fill("4A");
  await inspect(page, "kelas-baru");
  await button("Simpan kelas").click();
  await page.getByRole("heading", { name: "Kelas 4A" }).waitFor();

  await button("Impor CSV / Tempel").click();
  await page.getByRole("textbox", { name: "Daftar siswa" }).fill("No\tNama\tNISN\n1\tAyu Lestari\t0123456789\n2\tBima Pratama\n2\tCitra Dewi");
  await page.getByText("No. absen 2 ganda dalam daftar impor").waitFor();
  await inspect(page, "kelas-impor");
  assert.ok(await dialog().getByRole("button", { name: "Impor siswa" }).isDisabled(), "a list with a mistake cannot be imported");
  await page.getByRole("textbox", { name: "Daftar siswa" }).fill("1\tAyu Lestari\t0123456789\n2\tBima Pratama\n3\tCitra Dewi");
  await dialog().getByRole("button", { name: "Impor siswa" }).click();
  await toast("3 siswa");
  await page.getByRole("cell", { name: "Citra Dewi", exact: true }).waitFor();
  await translated();
  await inspect(page, "kelas");
});

step("attendance and notes are saved, and feed the message to a guardian", async () => {
  await page.getByRole("tab", { name: "Absensi & Rekap" }).click();
  await page.getByLabel("Tanggal", { exact: true }).fill(day);
  await page.getByLabel("Status kehadiran Bima Pratama, Hadir").selectOption("S");
  await page.getByText("2 hadir · 1 sakit").waitFor();
  await button("Simpan absensi").click();
  await page.getByText("1 hari tercatat").waitFor();
  await inspect(page, "kelas-absensi");

  await page.getByRole("tab", { name: "Catatan & P5" }).click();
  await button("Tambah catatan").click();
  const form = page.getByRole("form", { name: "Catatan baru" });
  await form.getByLabel("Siswa").selectOption({ label: "1. Ayu Lestari" });
  await form.getByLabel("Isi catatan").fill("Membantu teman membaca.");
  await button("Simpan catatan").click();
  await page.getByRole("heading", { name: "Daftar catatan (1)" }).waitFor();

  await page.getByRole("tab", { name: "Daftar Siswa" }).click();
  await button("Pesan wali untuk Ayu Lestari").click();
  const message = page.getByLabel("Isi pesan");
  await message.waitFor();
  assert.match(await message.inputValue(), /Ananda Ayu Lestari \(kelas 4A\)[\s\S]*Hadir 1 dari 1 hari[\s\S]*Membantu teman membaca/);
  await inspect(page, "kelas-pesan-wali");
  await page.keyboard.press("Escape");
  await page.locator("dialog").waitFor({ state: "detached" });
});

step("the first schedule entry brings its subject along", async () => {
  await page.goto(`${base}/jadwal?baru=1`);
  await page.getByLabel("Mapel", { exact: true }).fill("Matematika");
  await page.getByLabel("Nama kelas di jadwal").fill("4A");
  await page.getByLabel("Hari", { exact: true }).selectOption({ label: weekday });
  await page.getByLabel("Mulai", { exact: true }).fill("08:00");
  await page.getByLabel("Selesai", { exact: true }).fill("07:00");
  await button("Simpan jadwal").click();
  await page.getByText("Jam selesai harus setelah jam mulai.").waitFor();
  await page.getByLabel("Selesai", { exact: true }).fill("09:00");
  await button("Simpan jadwal").click();
  await toast("Jadwal disimpan");
  assert.equal(new URL(page.url()).search, "", "a reload must not open the form again");
  await translated();
  await inspect(page, "jadwal-pribadi");
});

step("a lesson is recorded from the schedule, and shows up at home and in the journal", async () => {
  await button("Mulai kelas").click();
  await button("Tautkan & lanjut").click();
  await page.getByLabel("Topik / tujuan pembelajaran").fill("Pecahan senilai");
  exam = await guru.request("POST", "/exams", { id: crypto.randomUUID(), title: "Ulangan Pecahan", subject: "Matematika", grade: 4, sources: [], body: emptyExam });
  await button("Tautkan materi, LKPD, atau ujian", false).click();
  await page.getByLabel("Naskah ujian").selectOption({ label: "Ulangan Pecahan" });
  await button("Diganti").click();
  assert.ok(await button("Simpan").isDisabled(), "a replaced lesson needs a reason");
  await button("Terlaksana").click();
  await inspect(page, "sesi-kelas");
  // An entry that was not saved comes back.
  await button("Tutup", true).last().click();
  await page.locator("dialog").waitFor({ state: "detached" });
  await button("Mulai kelas").click();
  await page.getByText("Draf yang belum tersimpan dipulihkan").waitFor();
  assert.equal(await page.getByLabel("Topik / tujuan pembelajaran").inputValue(), "Pecahan senilai");
  await button("Simpan").click();
  await toast("Catatan kelas disimpan");
  assert.equal((await guru.request("GET", `/journal?month=${day.slice(0, 7)}`)).logs[0].examId, exam.id);

  await page.goto(`${base}/jurnal?bulan=${day.slice(0, 7)}`);
  await page.getByText("Pecahan senilai").waitFor();
  await page.getByText("2 hadir · 1 sakit").waitFor();
  await inspect(page, "jurnal");
  await page.goto(`${base}/beranda`);
  await page.getByRole("heading", { name: "Jadwal hari ini" }).waitFor();
  await inspect(page, "beranda-jadwal");
});

step("the gradebook previews typed scores, keeps them over a reload and saves them", async () => {
  await page.goto(`${base}/nilai`);
  await button("Tambah kolom penilaian").click();
  await page.getByLabel("Tautan naskah (opsional)").selectOption("exam");
  await page.getByLabel("Pilih naskah ujian").selectOption({ label: "Ulangan Pecahan" });
  await page.waitForFunction(() => [...document.querySelectorAll("dialog input")].some(({ value }) => value === "Ulangan Pecahan"));
  await page.getByLabel("Judul penilaian").fill("Sumatif 1");
  await page.getByLabel("Tujuan Pembelajaran").fill("membandingkan pecahan");
  await button("Simpan kolom").click();
  await toast('Kolom "Sumatif 1" ditambahkan');
  assert.match(await page.getByRole("link", { name: "Lihat Ujian" }).getAttribute("href"), new RegExp(exam.id));

  const score = page.getByLabel("Nilai Sumatif 1 Ayu Lestari");
  const row = page.getByRole("row", { name: /Ayu Lestari/ });
  await score.fill("101");
  await page.getByText("Nilai maksimal 100.").waitFor();
  await score.fill("87,5");
  await row.getByText("= 88").waitFor();
  await row.getByText("Menunjukkan penguasaan yang baik dalam membandingkan pecahan.").waitFor();
  await page.reload();
  await toast("Draf nilai yang belum tersimpan dipulihkan");
  assert.equal(await score.inputValue(), "87,5");
  await page.getByLabel("Nilai Sumatif 1 Bima Pratama").fill("60");
  await button("Simpan kolom").click();
  await toast('Nilai "Sumatif 1" disimpan');
  await button("Pesan wali untuk Bima Pratama").waitFor();
  assert.match(await page.getByRole("link", { name: "Ke Studio Ujian" }).getAttribute("href"), new RegExp(exam.id));
  assert.match(await page.getByRole("link", { name: "Buat soal remedial baru" }).getAttribute("href"), /type=remedial&subject=Matematika&grade=4&semester=[12]$/);
  await translated();
  await inspect(page, "nilai");

  // Someone saves the same column elsewhere: the typed score survives, and nothing is overwritten.
  const { id, students } = await guru.request("GET", `/classrooms/${new URL(page.url()).searchParams.get("kelas")}`);
  const url = `/classrooms/${id}/gradebooks/${new URL(page.url()).searchParams.get("semester")}/${new URL(page.url()).searchParams.get("mapel")}`;
  const [column] = (await guru.request("GET", url)).assessments;
  await guru.request("PUT", `${url}/assessments/${column.id}/scores`, {
    version: column.version,
    scores: students.map((student) => ({ studentId: student.id, score: 70, remedial: null, excused: false })),
  });
  await score.fill("90");
  await button("Simpan kolom").click();
  await button("Muat ulang versi terbaru (pertahankan draf)").click();
  await page.getByText("Sumatif 1 (3 siswa)").waitFor();
  assert.equal(await score.inputValue(), "90");
  await button("Simpan kolom").click();
  await row.getByText("= 90").waitFor();
});

step("the toolkit picks every student once and makes groups", async () => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${base}/toolkit`);
  for (const label of ["Pilih 1 siswa", "Pilih berikutnya", "Pilih berikutnya"]) await button(label).click();
  await page.getByText("Semua siswa sudah terpilih").waitFor();
  const called = await page.getByRole("listitem").allInnerTexts();
  assert.equal(new Set(called).size, 3);
  await inspect(page, "toolkit");
  await page.getByRole("tab", { name: "Bagi Kelompok" }).click();
  await page.getByText("Siswa hanya 3, jadi dibagi menjadi 3 kelompok.").waitFor();
  await page.getByLabel("Hanya yang hadir hari ini").check();
  await page.getByText(/Menampilkan 2 siswa hadir|Absensi hari ini belum diisi/).waitFor();
  await inspect(page, "toolkit-kelompok");
});

step("the print pages carry the saved records", async () => {
  await page.goto(`${base}/cetak/mini-rapor`);
  await page.getByText("LAPORAN HASIL BELAJAR SEMENTARA").first().waitFor();
  assert.equal(await page.locator("article").count(), 3);
  await page.getByText("Membantu teman membaca.").waitFor();
  await translated();
  await page.goto(`${base}/cetak/analisis`);
  await page.getByText("Distribusi Nilai Akhir").waitFor();
  await translated();
  await page.goto(`${base}/cetak/jurnal?bulan=${day.slice(0, 7)}`);
  await page.getByText("Pecahan senilai").waitFor();
  await translated();
  await inspect(page, "cetak-jurnal");
});

step("phone: the screens fit and dialogs can be used", async () => {
  await page.setViewportSize(viewports.mobile);
  for (const path of ["kelas", "nilai", "jadwal", "jurnal", "toolkit", "beranda", "cetak/mini-rapor", "cetak/analisis", "cetak/jurnal"]) {
    await page.goto(`${base}/${path}`);
    await page.locator("h1").first().waitFor();
    await page.locator("[aria-busy=true]").first().waitFor({ state: "detached" });
    await inspect(page, `hp-${path.replace("/", "-")}`);
  }
  await page.goto(`${base}/jadwal`);
  await button("Mulai kelas").click();
  await page.getByLabel("Topik / tujuan pembelajaran").waitFor();
  await inspect(page, "hp-sesi-kelas");
});

step("another teacher sees none of it, and an ended plan only blocks changes", async () => {
  const [room] = (await guru.request("GET", "/classrooms")).items;
  const other = await stack.signUp("guru", "Guru Lain", "lain@example.test");
  await other.page.goto(`${base}/kelas?kelas=${room.id}`);
  await other.page.getByRole("heading", { name: "Belum ada kelas" }).waitFor();
  assert.doesNotMatch(await other.page.locator("body").innerText(), /Ayu Lestari/);
  await assert.rejects(other.request("GET", `/classrooms/${room.id}`), /404/);
  // Without a plan the page still opens, and the server refuses the new class.
  await other.page.getByRole("button", { name: "Tambah kelas", exact: true }).click();
  await other.page.getByLabel("Nama kelas").fill("5B");
  await other.page.getByRole("button", { name: "Simpan kelas" }).click();
  await other.page.locator("dialog[open]").getByRole("alert").waitFor();
  await other.context.close();
});
