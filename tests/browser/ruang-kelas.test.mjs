import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { viewports } from "./browser.mjs";
import { inspect, startStack } from "./stack.mjs";

const examId = crypto.randomUUID();
const question = (id, form, prompt, answer, score, more = {}) => ({
  id,
  form,
  prompt,
  answer,
  score,
  difficulty: "easy",
  options: [],
  explanation: "Ada di materi.",
  rubric: "",
  level: "C1",
  ...more,
});
const exam = {
  type: "daily",
  semester: 1,
  minutes: 60,
  difficulty: "easy",
  counts: { multipleChoice: 1, shortAnswer: 1, essay: 1 },
  summary: "",
  header: {},
  questions: [
    question("pg", "multipleChoice", "Apa organ utama pernapasan?", "A", 10, { options: ["Paru-paru", "Jantung", "Lambung"] }),
    question("isian", "shortAnswer", "Di mana gas bertukar?", "Alveolus", 5),
    question("uraian", "essay", "Jelaskan cara menjaga paru-paru.", "Tidak merokok.", 5, { rubric: "Rahasia guru" }),
  ],
};
let stack, base, guru, page, murid, code;
const pins = {};

before(async () => {
  stack = await startStack({ apps: ["guru"], env: { PAYMENTS: "simulation" } });
  base = stack.url("guru");
  guru = await stack.signUp("guru", "Ratna Uji", "ratna@example.test");
  page = guru.page;
  const invoice = await guru.request("POST", "/plan/invoices");
  await guru.request("POST", `/invoices/${invoice.id}/simulated-payment`);
  await guru.request("POST", "/subjects", { name: "IPAS" });
  const now = new Date();
  const room = await guru.request("POST", "/classrooms", { name: "4A", grade: 4, academicYear: now.getFullYear() - (now.getMonth() < 6 ? 1 : 0) });
  await guru.request("POST", `/classrooms/${room.id}/students`, {
    version: 1,
    students: ["Ahmad Fauzi", "Bunga Citra"].map((name, index) => ({ name, rollNumber: index + 1, nisn: null })),
  });
  const me = await guru.request("GET", "/me");
  stack.sql(`insert into documents (id, account_id, kind, title, subject, grade, body, status, generated_at)
    values ('${examId}', '${me.id}', 'exam', 'Ulangan Paru-paru', 'IPAS', 4, $j$${JSON.stringify(exam)}$j$, 'ready', now())`);
  const context = await stack.browser.newContext({ viewport: viewports.mobile });
  murid = await context.newPage();
  murid.setDefaultTimeout(25_000);
});
after(() => stack?.stop());

let broken = false;
const step = (name, run) =>
  test(name, async (t) => {
    if (broken) return t.skip("an earlier step failed");
    broken = true;
    await run();
    broken = false;
  });

const button = (on, name, exact = true) => on.getByRole("button", { name, exact });
const translated = async (on) => assert.doesNotMatch(await on.locator("body").innerText(), /\b(portal|room|draft|submission|sync|mode|class|studio)\.[a-zA-Z][\w.]+/);
const says = (text) => page.getByRole("status").getByText(text, { exact: false }).first().waitFor();

async function signIn(name) {
  await murid.goto(`${base}/ruang/${code}`);
  await button(murid, name, false).click();
  for (const digit of pins[name]) await button(murid, digit).click();
  await button(murid, "Masuk").click();
  await murid.getByRole("heading", { name: `Halo, ${name}!` }).waitFor();
}

step("a teacher opens the class and hands out PIN cards", async () => {
  await page.goto(`${base}/kelas`);
  await page.getByRole("link", { name: "Ruang Kelas", exact: true }).click();
  await page.getByRole("heading", { name: "Buka Ruang Kelas untuk 4A" }).waitFor();
  assert.equal(await button(page, "Buka Ruang Kelas").isEnabled(), false);
  await page.getByRole("checkbox").check();
  await button(page, "Buka Ruang Kelas").click();
  code = (await page.getByRole("img", { name: /^Kode kelas/ }).innerText()).replace("-", "");
  assert.match(code, /^[A-Z2-9]{6}$/);
  await button(page, "Terbitkan PIN Siswa Baru").click();
  const cards = page.locator(".pin-card");
  await cards.nth(1).waitFor();
  for (const [index, name] of ["Ahmad F.", "Bunga C."].entries()) pins[name] = await cards.nth(index).locator("p strong").innerText();
  await translated(page);
  await inspect(page, "ruang-kartu");
  await page.reload();
  await page.getByText("PIN aktif").first().waitFor();
  assert.equal(await cards.count(), 0);
});

step("the link in an exam starts sharing, and approved scores get a column", async () => {
  await page.goto(`${base}/ujian?hasil=${examId}`);
  await page.getByRole("link", { name: "Bagikan ke Ruang Kelas" }).click();
  await page.waitForFunction(() => document.querySelector("[name=title]")?.value === "Ulangan Paru-paru");
  await inspect(page, "ruang-bagikan");
  await button(page, "Bagikan & Publikasikan").click();
  await says("berhasil dibagikan");
  await page.getByText("Kolom: Ulangan Paru-paru (Maks 100)").waitFor();
  assert.equal(stack.sql("select count(*) from class_assignments"), "1");
});

step("a student finds the class by its code and signs in with a PIN", async () => {
  await murid.goto(`${base}/masuk`);
  await button(murid, "Murid").click();
  await murid.getByLabel("Kode Kelas").fill("abc");
  await button(murid, "Masuk ke Kelas").click();
  await murid.getByRole("alert").getByText("Masukkan 6 huruf/angka").waitFor();
  await murid.getByLabel("Kode Kelas").fill(`${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase());
  await button(murid, "Masuk ke Kelas").click();
  await button(murid, "Ahmad F.", false).click();
  assert.doesNotMatch(await murid.locator("body").innerText(), /Fauzi/);
  await murid.getByLabel("Ketik atau ketuk PIN").fill(pins["Ahmad F."] === "0000" ? "1111" : "0000");
  await button(murid, "Masuk").click();
  await murid.getByRole("alert").getByText("PIN atau kode kelas belum sesuai").waitFor();
  await inspect(murid, "ruang-pin");
  await signIn("Ahmad F.");
  await translated(murid);
  await inspect(murid, "ruang-beranda");
});

step("answers survive a reload and a lost connection, and count once", async () => {
  await murid.getByRole("link", { name: /Ulangan Paru-paru/ }).click();
  await murid.getByRole("radio", { name: /Paru-paru/ }).check();
  await murid.getByRole("textbox", { name: "Di mana gas bertukar?" }).fill("alveolus.");
  await murid.reload();
  await murid.getByText("Draf jawaban dari perangkat ini dipulihkan.").waitFor();
  assert.equal(await murid.getByRole("radio", { name: /Paru-paru/ }).isChecked(), true);
  await murid.getByRole("textbox", { name: "Jelaskan cara menjaga paru-paru." }).fill("Tidak merokok.");
  assert.doesNotMatch(await murid.content(), /Rahasia guru|Ada di materi/);

  // The answers arrive, but the reply gets lost.
  await murid.route("**/attempts/1", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await button(murid, "Kirim Jawaban").click();
  await murid.getByText("Koneksi terputus sebelum konfirmasi", { exact: false }).waitFor();
  assert.equal(await murid.getByRole("radio").first().isDisabled(), true);
  await murid.unroute("**/attempts/1");
  await button(murid, "Kirim Jawaban").click();
  await murid.getByRole("heading", { name: "Jawaban Terkirim" }).waitFor();
  await murid.getByText("sedang menunggu diperiksa guru", { exact: false }).waitFor();
  assert.equal(stack.sql("select count(*) from class_submissions"), "1");
  assert.equal(await button(murid, "Kirim Jawaban").count(), 0);
});

step("the teacher grades, approves, and settles a score that was changed by hand", async () => {
  await page.reload();
  await button(page, "Koreksi").click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByText("Tidak merokok.").first().waitFor();
  await inspect(page, "ruang-koreksi");
  await dialog.getByRole("spinbutton").nth(2).fill("4");
  await dialog.getByLabel("Catatan guru").nth(2).fill("Tambahkan satu cara lagi.");
  await button(dialog, "Simpan Koreksi").click();
  await says("Koreksi jawaban siswa tersimpan");
  await page.locator("dialog").waitFor({ state: "detached" });
  await button(page, "Setujui & Masukkan Semua (1)").click();
  await says("1 nilai disetujui dan masuk");
  await page
    .getByRole("row", { name: /Ahmad Fauzi/ })
    .getByText("Masuk Buku Nilai")
    .waitFor();
  assert.equal(stack.sql("select score from scores"), "95.00");

  await murid.reload();
  await murid.getByText("NILAI DISAHKAN GURU").waitFor();
  await murid.getByText("95", { exact: true }).waitFor();
  await murid.getByText("Tambahkan satu cara lagi.").waitFor();
  assert.equal(await murid.getByText("Rahasia guru").count(), 0);
  await inspect(murid, "ruang-hasil");

  stack.sql("update scores set score = 60");
  await button(page, "Lihat / Ubah").click();
  await dialog.getByRole("spinbutton").nth(2).fill("5");
  await button(dialog, "Simpan Koreksi").click();
  await page.locator("dialog").waitFor({ state: "detached" });
  await button(page, "Setujui & Masukkan Semua (1)").click();
  await button(page, "Pakai nilai tugas").click();
  await says("Nilai tugas berhasil diterapkan");
  assert.equal(stack.sql("select score from scores"), "100.00");
  await translated(page);
});

step("signing out clears a shared device, and a closed class lets nobody in", async () => {
  await button(murid, "Keluar").click();
  await murid.getByRole("heading", { name: "Siapa namamu?" }).waitFor();
  assert.equal(await murid.evaluate(() => localStorage.getItem("imajilearn_drafts")), null);
  await signIn("Bunga C.");
  await button(page, "Keluar Semua Perangkat").click();
  await button(page.locator("dialog[open]"), "Keluarkan Semua").click();
  await says("Semua perangkat murid telah dikeluarkan");
  await murid.reload();
  await murid.getByRole("heading", { name: "Siapa namamu?" }).waitFor();
  await page.locator("dialog").waitFor({ state: "detached" });
  await button(page, "Tutup Ruang").click();
  await says("Ruang Kelas ditutup sementara");
  await murid.reload();
  await murid.getByRole("alert").getByText("tidak ditemukan atau sedang ditutup").waitFor();
  await page.setViewportSize(viewports.mobile);
  await inspect(page, "ruang-mobile");
});
