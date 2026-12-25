import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { viewports } from "./browser.mjs";
import { inspect, startStack } from "./stack.mjs";

let stack, base, guru, page;

before(async () => {
  stack = await startStack({ apps: ["guru"], env: { PAYMENTS: "simulation", AI: "fixture" } });
  base = stack.url("guru");
  guru = await stack.signUp("guru", "Ratna Uji", "ratna@example.test");
  const invoice = await guru.request("POST", "/plan/invoices");
  await guru.request("POST", `/invoices/${invoice.id}/simulated-payment`);
  page = guru.page;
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

const button = (name, exact = true) => page.getByRole("button", { name, exact });
const dialog = () => page.locator("dialog[open]");
const saved = () => page.getByRole("status").getByText("Tersimpan", { exact: true }).waitFor();
const translated = async () => assert.doesNotMatch(await page.locator("body").innerText(), /\b(studio|home|class|projector|nav)\.[a-z][\w.]+/);

step("an exam is prepared from a summary, edited, and filled by AI", async () => {
  await page.goto(`${base}/ujian?create=1&type=midterm&grade=5&semester=2`);
  assert.equal(await page.getByLabel("Jenis ujian").inputValue(), "midterm");
  assert.equal(await page.getByLabel("Kelas", { exact: true }).inputValue(), "5");
  await page.getByLabel("Mata pelajaran", { exact: true }).fill("IPAS");
  await button("Siapkan naskah").click();
  await page.getByText("Pilih materi atau tulis ringkasan materi.").waitFor();
  await page.getByLabel("Ringkasan materi").fill("Air laut menguap karena panas matahari. Uap air menjadi awan. Awan menurunkan hujan.");
  await button("Siapkan naskah").click();
  await page.waitForURL(/hasil=/);
  await page.getByRole("heading", { name: "PTS / UTS", level: 1 }).waitFor();

  await button("Cetak soal").click();
  await page.getByRole("alert").getByText("Isi kop sekolah", { exact: false }).waitFor();
  await page.getByLabel("Nama sekolah").fill("SD Contoh");
  await page.getByLabel("Pilihan ganda 1", { exact: true }).fill("Soal dari guru?");
  await saved();
  await button("Isi otomatis").click();
  await page.getByLabel("Uraian 2", { exact: true }).and(page.locator(":not(:disabled)")).waitFor({ timeout: 20_000 });
  await page.waitForFunction(() => document.querySelector('textarea[aria-label="Uraian 2"]').value !== "", undefined, { timeout: 20_000 });
  assert.equal(await page.getByLabel("Pilihan ganda 1", { exact: true }).inputValue(), "Soal dari guru?");
  await translated();
  await inspect(page, "ujian-naskah");

  await page.getByRole("tab", { name: "Naskah soal" }).press("ArrowRight");
  await page.getByRole("heading", { name: "Kisi-kisi soal" }).waitFor();
  await page.getByRole("tab", { name: "Kisi-kisi" }).press("End");
  await page.getByLabel("Skor Pilihan ganda 1", { exact: false }).first().waitFor();
  await inspect(page, "ujian-kunci");
});

step("an edit survives a reload, and another device never overwrites it", async () => {
  const id = new URL(page.url()).searchParams.get("hasil");
  await page.getByRole("tab", { name: "Naskah soal" }).click();
  await page.getByLabel("Isian singkat 1", { exact: true }).fill("Dari mana hujan berasal?");
  await saved();
  await page.reload();
  await page.waitForFunction(() => document.querySelector('textarea[aria-label="Isian singkat 1"]')?.value === "Dari mana hujan berasal?");
  const { version, title, subject, grade, body } = await guru.request("GET", `/exams/${id}`);
  await guru.request("PUT", `/exams/${id}`, { version, title, subject, grade, body: { ...body, header: { ...body.header, school: "SD Lain" } } });
  await page.getByLabel("Isian singkat 1", { exact: true }).fill("Diubah di sini");
  await button("Muat versi terbaru").click();
  await page.waitForFunction(() => document.querySelector('textarea[aria-label="Nama sekolah"]').value === "SD Lain");
});

step("exams are copied for a remedial, renamed and deleted", async () => {
  await button("Salin untuk remedial").click();
  await page.getByRole("heading", { name: "Remedial", level: 1 }).waitFor();
  await button("Semua naskah").click();
  await button("Ubah nama Remedial", false).click();
  await dialog().getByLabel("Nama naskah").fill("Remedial daur air");
  await dialog().getByRole("button", { name: "Simpan" }).click();
  await page.getByText("Remedial daur air", { exact: true }).waitFor();
  await inspect(page, "ujian-pustaka");
  await button("Hapus Remedial daur air", false).click();
  await dialog().getByRole("button", { name: "Hapus naskah" }).click();
  await page.getByText("Remedial daur air", { exact: true }).waitFor({ state: "detached" });
  await page.setViewportSize(viewports.mobile);
  await inspect(page, "ujian-hp-pustaka");
  await page.locator(".exam-saved-open").first().click();
  await page.getByRole("heading", { name: "PTS / UTS", level: 1 }).waitFor();
  await inspect(page, "ujian-hp");
  await page.setViewportSize(viewports.laptop);
});

step("printing shows only the paper", async () => {
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.getByRole("tab").first().isVisible(), false);
  assert.ok(await page.locator(".exam-print-value", { hasText: "Soal dari guru?" }).isVisible());
  const pages = await page.pdf({ format: "A4" });
  assert.ok(pages.length > 5000);
  await page.emulateMedia({ media: null });
});
