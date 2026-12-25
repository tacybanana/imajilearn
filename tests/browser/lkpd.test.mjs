import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { viewports } from "./browser.mjs";
import { inspect, startStack } from "./stack.mjs";

const text = "Paru-paru adalah organ utama pernapasan manusia. Udara masuk melalui hidung menuju trakea. Trakea bercabang menjadi bronkus. Alveolus menukar oksigen dengan darah.";
let stack, base, guru, page;

before(async () => {
  stack = await startStack({ apps: ["guru"], env: { PAYMENTS: "simulation", AI: "fixture" } });
  base = stack.url("guru");
  guru = await stack.signUp("guru", "Ratna Uji", "ratna@example.test");
  const invoice = await guru.request("POST", "/plan/invoices");
  await guru.request("POST", `/invoices/${invoice.id}/simulated-payment`);
  page = guru.page;
  await page.addInitScript(() => (window.print = () => (window.printed = document.querySelector(".lkpd-print-root").className)));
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
const says = (text) => page.getByRole("status").getByText(text).first().waitFor();
const translated = async () => assert.doesNotMatch(await page.locator("body").innerText(), /\b(studio|home|class|projector|nav)\.[a-z][\w.]+/);
const letters = () => page.locator(".lkpd-student-sheet .lkpd-tts-cell.is-open").count();
const ready = () => button("Buat ulang").and(page.locator(":enabled")).waitFor({ timeout: 20_000 });

async function create(type, more = async () => {}) {
  await page.goto(`${base}/lkpd?create=1`);
  await button(type).click();
  await button("Teks manual").click();
  await page.getByLabel("Judul sumber (opsional)").fill("Pernapasan");
  await page.getByLabel("Teks materi sumber").fill(text);
  await more();
  await button(`Buat LKPD ${type}`).click();
  await page.waitForURL(/hasil=/);
  await ready();
}

step("a crossword is made from a text, and the puzzle follows every edit", async () => {
  await page.goto(`${base}/lkpd`);
  await page.getByRole("heading", { name: "Belum ada LKPD" }).waitFor();
  await button("Buat LKPD pertama").click();
  await button("Buat LKPD Teka-teki silang").click();
  await page.getByRole("alert").getByText("Pilih satu materi sumber").waitFor();
  await create("Teka-teki silang", () => page.getByLabel("Jumlah kata", { exact: false }).fill("6"));
  await translated();
  await inspect(page, "lkpd-silang");

  const before = await letters();
  await button("Tambah kata").click();
  const answers = page.getByLabel(/^Jawaban kata/);
  await answers.last().fill("Zzz");
  await page.getByText("belum dapat bersilangan", { exact: false }).waitFor();
  assert.equal(await button("Simpan").isEnabled(), true);
  await answers.last().fill("Paru-paru");
  await page.waitForFunction((n) => document.querySelectorAll(".lkpd-student-sheet .lkpd-tts-cell.is-open").length > n, before);
  await button("Simpan").click();
  await says("Perubahan LKPD tersimpan");
  const after = await letters();
  await page.reload();
  await page.locator(".lkpd-tts-table").first().waitFor();
  assert.equal(await letters(), after);
});

step("unsaved work is kept until the teacher gives it up", async () => {
  await page.getByLabel("Judul LKPD").fill("Judul sementara");
  await button("Semua LKPD").click();
  await dialog().getByRole("button", { name: "Batal" }).click();
  await page.locator("dialog").waitFor({ state: "detached" });
  assert.equal(await page.getByLabel("Judul LKPD").inputValue(), "Judul sementara");
  await button("Semua LKPD").click();
  await dialog().getByRole("button", { name: "Buang perubahan" }).click();
  await page.getByRole("heading", { name: "Koleksi LKPD" }).waitFor();
  assert.equal(await page.getByText("Judul sementara").count(), 0);
});

step("matching refuses what would not fit, and another device is not overwritten", async () => {
  await create("Menjodohkan");
  const id = new URL(page.url()).searchParams.get("hasil");
  const left = page.getByLabel("Kolom kiri *");
  const first = await left.first().inputValue();
  await left.nth(1).fill(first);
  await page.getByText("Sama dengan nomor 1.").waitFor();
  await button("Simpan").click();
  await page.getByRole("alert").getByText("Sama dengan nomor 1.").waitFor();
  await left.nth(1).fill("Trakea");
  const { version, title, subject, grade, body } = await guru.request("GET", `/worksheets/${id}`);
  await guru.request("PUT", `/worksheets/${id}`, { version, title: "Dari ponsel", subject, grade, body });
  await button("Simpan").click();
  await button("Muat ulang LKPD").click();
  await page.waitForFunction(() => document.querySelector("#lkpd-edit-title").value === "Dari ponsel");

  await button("Cetak Lembar Siswa").click();
  assert.match(await page.evaluate(() => window.printed), /student-only/);
  await button("Cetak Kunci saja").click();
  assert.match(await page.evaluate(() => window.printed), /key-only/);
});

step("a foldable, a picture to label and an observation fill their sheets", async () => {
  await create("Lipat-lipatan", async () => {
    await button("Akordeon", false).click();
    await page.getByLabel("Jumlah panel", { exact: false }).selectOption("5");
    await page.getByLabel("Sertakan ilustrasi sampul").check();
  });
  assert.equal(await page.locator(".lkpd-foldable-box.is-panel").count(), 5);
  await page.waitForFunction(() => document.querySelector(".lkpd-foldable-cover-img")?.naturalWidth > 0);
  await inspect(page, "lkpd-lipat");
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.getByRole("button").first().isVisible(), false);
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  assert.equal(pdf.match(/\/Type\s*\/Page\b/g).length, 2, "one sheet and one guide");
  await page.emulateMedia({ media: null });

  await create("Melabeli gambar");
  await page.waitForFunction(() => document.querySelector(".lkpd-labeling-img")?.naturalWidth > 0);
  await create("Pengamatan");
  await button("Tambah kolom").click();
  await page.getByLabel("Kolom 3", { exact: true }).first().fill("Warna");
  await page.getByLabel("Warna", { exact: true }).fill("Kekuningan");
  await button("Simpan").click();
  await says("Perubahan LKPD tersimpan");
  await button("Mode proyektor").click();
  await button("Tampilkan kunci jawaban").click();
  await page.locator(".lkpd-key-table").getByText("Kekuningan").waitFor();
  await button("Keluar proyektor").click();
});

step("the library filters, copies and deletes, also on a phone", async () => {
  await page.goto(`${base}/lkpd`);
  await page.getByText("5 / 20 LKPD").waitFor();
  await page.getByLabel("Filter jenis LKPD").selectOption("matching");
  assert.equal(await page.locator(".lkpd-saved-item").count(), 1);
  await button("Duplikasi Dari ponsel").click();
  await page.getByText("Dari ponsel (salinan)").waitFor();
  await button("Hapus Dari ponsel (salinan)").click();
  await dialog().getByRole("button", { name: "Hapus LKPD" }).click();
  await page.locator(".lkpd-saved-item", { hasText: "(salinan)" }).waitFor({ state: "detached" });
  await page.setViewportSize(viewports.mobile);
  await inspect(page, "lkpd-hp-pustaka");
  await page.goto(`${base}/lkpd?create=1`);
  await button("Lipat-lipatan").click();
  await inspect(page, "lkpd-hp-buat");
  await page.goto(`${base}/lkpd`);
  await page.locator(".lkpd-saved-open").first().click();
  await page.getByRole("heading", { name: "Sunting LKPD" }).waitFor();
  await inspect(page, "lkpd-hp");
  await page.setViewportSize(viewports.laptop);
});

step("a material lists its worksheets", async () => {
  const material = crypto.randomUUID();
  const made = await guru.context.request.post(`${base}/api/v1/materials`, { multipart: { id: material, title: "Sistem Pernapasan", text }, headers: { Origin: base } });
  assert.ok(made.ok());
  await page.goto(`${base}/materi/${material}/lkpd`);
  await page.getByText("Belum ada LKPD untuk materi ini").waitFor();
  await page.getByRole("link", { name: "Buat LKPD baru" }).click();
  assert.equal(await page.getByRole("radio", { name: "Sistem Pernapasan" }).isChecked(), true);
  await button("Menjodohkan").click();
  await button("Buat LKPD Menjodohkan").click();
  await ready();
  await page.goto(`${base}/materi/${material}/lkpd`);
  await page.getByRole("link", { name: /Menjodohkan · Sistem Pernapasan/ }).waitFor();
  await inspect(page, "lkpd-materi");
});
