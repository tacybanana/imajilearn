import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { viewports } from "./browser.mjs";
import { inspect, startStack } from "./stack.mjs";

const password = "kata-sandi-uji";
let stack;
let school;
let guru;
before(async () => {
  stack = await startStack({ apps: ["guru", "school"], env: { PAYMENTS: "simulation" } });
  school = stack.url("school");
  guru = stack.url("guru");
});
after(() => stack?.stop());

async function open(viewport = viewports.laptop) {
  const context = await stack.browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(25_000);
  return page;
}

async function register(page, name, email, nameLabel = "Nama lengkap") {
  await page.getByLabel(nameLabel).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Kata sandi", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Buat akun" }).click();
  await page.getByRole("heading", { name: "Verifikasi email" }).waitFor();
  await page.goto(stack.mailLink(email));
  await page.getByRole("button", { name: "Konfirmasi email" }).click();
}

test("the landing works on every screen, keeps its theme, and answers questions", async () => {
  for (const [name, viewport] of Object.entries(viewports)) {
    const page = await open(viewport);
    const problems = [];
    page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
    await page.goto(school);
    await page.getByRole("heading", { name: "Satu platform untuk semua jenjang sekolah" }).waitFor();
    await inspect(page, `sekolah-landing-${name}`);

    await page.getByRole("button", { name: "Mode Terang" }).click();
    await page.reload();
    await page.getByRole("button", { name: "Mode Gelap" }).waitFor();
    await inspect(page, `sekolah-landing-terang-${name}`);

    await page.getByRole("tab", { name: "MI Anggrek" }).click();
    await page.getByRole("tabpanel").getByText("kelas pribadi yang terbuka untuk sekolah").waitFor();
    await page.getByRole("searchbox", { name: "Cari pertanyaan" }).fill("dapodik");
    await page.getByText("1 pertanyaan", { exact: true }).waitFor();
    await page.getByText("Apakah ImajiLearn menggantikan Dapodik dan ARKAS?").click();
    await page.getByText("Pelaporan resmi tetap melalui Dapodik").waitFor();

    const menu = page.getByRole("button", { name: "Buka menu" });
    if (await menu.isVisible()) {
      await menu.click();
      await page.locator("#landing-menu").getByRole("link", { name: "Harga" }).click();
      await page.locator("#landing-menu").waitFor({ state: "hidden" });
      await page.waitForURL(`${school}/#harga`);
    }
    // A shader that fails to compile only shows up here, because the page falls back to its gradient.
    assert.deepEqual(problems, []);
    await page.context().close();
  }
});

test("a school pays, invites a teacher, and the teacher joins from another device", async () => {
  const admin = await open();
  await admin.goto(school);
  await admin.getByRole("link", { name: "Daftarkan Sekolah" }).first().click();
  await register(admin, "Kepala Uji", "kepala@example.test");
  await admin.waitForURL(`${school}/baru`);
  await admin.getByLabel("Nama sekolah").fill("SD Uji Merdeka");
  await admin.getByLabel("NPSN").fill("12345678");
  await admin.getByLabel("Saya menyetujui").check();
  await inspect(admin, "sekolah-baru");
  await admin.getByRole("button", { name: "Buat sekolah" }).click();
  await admin.waitForURL(`${school}/langganan`);
  await admin.goto(`${school}/anggota`);
  await admin.getByRole("heading", { name: "Paket sekolah belum aktif" }).waitFor();
  await admin.getByRole("link", { name: "Buka paket sekolah" }).click();
  await admin.getByRole("button", { name: "Buat tagihan" }).click();
  await admin.getByRole("button", { name: "Aktifkan paket simulasi" }).click();
  await admin.getByText("Paket aktif sampai").waitFor();
  await inspect(admin, "sekolah-langganan");
  await admin.getByRole("link", { name: "Buka dashboard sekolah" }).click();
  await admin.getByRole("heading", { name: "Profil sekolah" }).waitFor();
  await inspect(admin, "sekolah-beranda");

  // The menu search opens with a shortcut and works without a mouse.
  await admin.keyboard.press("Control+k");
  await admin.getByRole("combobox").fill("undang email");
  await inspect(admin, "sekolah-cari");
  await admin.keyboard.press("Enter");
  await admin.waitForURL(`${school}/undangan`);
  await admin.getByLabel("Email penerima").fill("guru@example.test");
  await admin.getByRole("button", { name: "Buat undangan" }).click();
  await admin.getByRole("heading", { name: "Tautan untuk guru@example.test" }).waitFor();
  await admin.getByText("Email dikirim.").waitFor();
  await inspect(admin, "sekolah-undangan-siap");
  await admin.getByRole("button", { name: "Selesai" }).click();

  const teacher = await open(viewports.mobile);
  await teacher.goto(stack.mailLink("guru@example.test"));
  await teacher.waitForURL("**/masuk?lanjut=*");
  await teacher.getByRole("link", { name: "Daftar", exact: true }).click();
  await register(teacher, "Guru Uji", "guru@example.test", "Nama");
  await teacher.getByText("SD Uji Merdeka mengundang guru@example.test").waitFor();
  await inspect(teacher, "guru-gabung");
  await teacher.getByLabel("Saya menyetujui").check();
  await teacher.getByRole("button", { name: "Gabung sekolah" }).click();
  await teacher.waitForURL(`${guru}/beranda`);
  await teacher.goto(`${guru}/langganan`);
  await teacher.getByText("Akses Guru dari SD Uji Merdeka.").waitFor();
  await inspect(teacher, "guru-langganan-ponsel");

  await admin.reload();
  await admin.getByLabel("Semua").check();
  await admin.getByRole("cell", { name: "Diterima" }).waitFor();
  await inspect(admin, "sekolah-undangan");
  await admin.getByRole("link", { name: "Anggota & Peran" }).click();
  await admin.getByRole("button", { name: "Keluarkan Guru Uji" }).waitFor();
  await inspect(admin, "sekolah-anggota");
  await admin.setViewportSize(viewports.mobile);
  await inspect(admin, "sekolah-anggota-ponsel");

  // A teacher has no dashboard here, even through a direct address.
  await teacher.goto(`${school}/masuk?lanjut=/anggota`);
  await teacher.getByLabel("Email", { exact: true }).fill("guru@example.test");
  await teacher.getByLabel("Kata sandi", { exact: true }).fill(password);
  await teacher.getByRole("button", { name: "Masuk", exact: true }).click();
  await teacher.getByRole("link", { name: "Buka ImajiLearn Guru" }).waitFor();
  assert.equal(await teacher.getByRole("table").count(), 0);
  await admin.context().close();
  await teacher.context().close();
});

test("appointing an admin asks for the password", async () => {
  const admin = await stack.paidSchool("SD Kenanga Uji", "kenanga@example.test");
  await stack.joinSchool(admin, "Pak Joko", "joko.kenanga@example.test", "OPERATOR");
  const { page } = admin;
  await page.goto(`${school}/anggota`);
  await page.getByRole("button", { name: "Ubah peran Pak Joko" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Peran").selectOption("TEACHER");
  assert.equal(await dialog.getByLabel("Kata sandi Anda").count(), 0);
  await dialog.getByLabel("Peran").selectOption("ADMIN");
  await inspect(page, "sekolah-angkat-admin");
  await dialog.getByLabel("Kata sandi Anda").fill("salah-sekali");
  await dialog.getByRole("button", { name: "Simpan peran" }).click();
  await dialog.getByText("Kata sandi saat ini salah.").waitFor();
  await dialog.getByLabel("Kata sandi Anda").fill(password);
  await dialog.getByRole("button", { name: "Simpan peran" }).click();
  await dialog.waitFor({ state: "hidden" });
  await page.getByRole("row", { name: /Pak Joko/ }).getByText("Admin", { exact: true }).waitFor();

  await page.goto(`${school}/undangan`);
  await page.getByLabel("Email penerima").fill("wakil@example.test");
  await page.getByLabel("Peran").selectOption("ADMIN");
  await page.getByLabel("Kata sandi Anda").fill(password);
  await inspect(page, "sekolah-undang-admin");
  await page.getByRole("button", { name: "Buat undangan" }).click();
  await page.getByText("Tautan untuk wakil@example.test").waitFor();
  await admin.context.close();
});

test("an invitation for another email offers an account switch", async () => {
  const admin = await open();
  await admin.goto(`${school}/masuk`);
  await admin.getByLabel("Email", { exact: true }).fill("kepala@example.test");
  await admin.getByLabel("Kata sandi", { exact: true }).fill(password);
  await admin.getByRole("button", { name: "Masuk", exact: true }).click();
  await admin.waitForURL("**/beranda");
  await admin.goto(`${school}/undangan`);
  await admin.getByLabel("Email penerima").fill("operator@example.test");
  await admin.getByLabel("Peran").selectOption("OPERATOR");
  await admin.getByLabel("Kirim undangan lewat email").uncheck();
  await admin.getByRole("button", { name: "Buat undangan" }).click();
  const link = await admin.locator("code").innerText();
  assert.ok(link.startsWith(`${school}/gabung#`));
  await admin.goto(link);
  await admin.getByText("Undangan ini untuk o***@example.test").waitFor();
  await inspect(admin, "sekolah-salah-email");
  await admin.getByRole("button", { name: "Ganti akun" }).click();
  await admin.waitForURL("**/masuk?lanjut=*");
  await admin.context().close();
});
