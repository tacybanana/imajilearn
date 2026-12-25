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
  page.setDefaultTimeout(8000);
  return page;
}

async function register(page, name, email) {
  await page.getByLabel("Nama lengkap").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Buat akun" }).click();
  await page.getByRole("heading", { name: "Cek email untuk verifikasi" }).waitFor();
  await page.goto(stack.mailLink(email));
  await page.getByRole("button", { name: "Verifikasi email" }).click();
}

test("landing fits every viewport and the demo reports a clash", async () => {
  for (const [name, viewport] of Object.entries(viewports)) {
    const page = await open(viewport);
    await page.goto(school);
    await inspect(page, `sekolah-landing-${name}`);
    await page.getByText("Pak Yusuf juga mengajar kelas 4A").waitFor();
    await page.getByRole("button", { name: "Bu Ratna" }).click();
    await page.getByText("Pak Yusuf juga mengajar kelas 4A").waitFor({ state: "detached" });
    await page.getByRole("heading", { name: "Dari bel masuk" }).scrollIntoViewIfNeeded();
    await inspect(page, `sekolah-hari-${name}`);
    await page.context().close();
  }
});

test("a school pays, invites a teacher, and the teacher joins from another device", async () => {
  const admin = await open();
  await admin.goto(school);
  await admin.getByRole("link", { name: "Daftarkan sekolah" }).first().click();
  await register(admin, "Kepala Uji", "kepala@example.test");
  await admin.waitForURL(`${school}/baru`);
  await admin.getByLabel("Nama sekolah").fill("SD Uji Merdeka");
  await admin.getByLabel("NPSN").fill("12345678");
  await admin.getByLabel("Saya setuju").check();
  await inspect(admin, "sekolah-baru");
  await admin.getByRole("button", { name: "Daftarkan sekolah" }).click();
  await admin.waitForURL(`${school}/langganan`);
  await admin.goto(`${school}/anggota`);
  await admin.getByText("Aktifkan paket sekolah untuk membuka dasbor.").waitFor();
  await admin.getByRole("link", { name: "Buka Langganan" }).click();
  await admin.getByRole("button", { name: "Buat tagihan" }).click();
  await admin.getByRole("button", { name: "Bayar simulasi" }).click();
  await admin.getByText("Aktif sampai").waitFor();
  await inspect(admin, "sekolah-langganan");
  await admin.getByRole("link", { name: "Beranda" }).click();
  await admin.getByText("dari 20 kursi").waitFor();
  await inspect(admin, "sekolah-beranda");

  await admin.getByRole("link", { name: "Undang staf" }).click();
  await admin.waitForFunction(() => document.activeElement?.getAttribute("name") === "email");
  await admin.getByLabel("Email staf").fill("guru@example.test");
  await admin.getByRole("button", { name: "Buat undangan" }).click();
  await admin.getByRole("dialog").getByText("Email terkirim ke guru@example.test.").waitFor();
  await inspect(admin, "sekolah-undangan-siap");
  await admin.getByRole("button", { name: "Tutup" }).click();

  const teacher = await open(viewports.mobile);
  await teacher.goto(stack.mailLink("guru@example.test"));
  await teacher.waitForURL("**/masuk?lanjut=*");
  await teacher.getByRole("link", { name: "Buat akun" }).click();
  await register(teacher, "Guru Uji", "guru@example.test");
  await teacher.getByRole("heading", { name: "Gabung dengan SD Uji Merdeka" }).waitFor();
  await inspect(teacher, "guru-gabung");
  await teacher.getByLabel("Saya setuju").check();
  await teacher.getByRole("button", { name: "Setuju dan gabung" }).click();
  await teacher.waitForURL(`${guru}/beranda`);
  await teacher.goto(`${guru}/langganan`);
  await teacher.getByText("Akses Guru ditanggung SD Uji Merdeka.").waitFor();
  await inspect(teacher, "guru-langganan-ponsel");

  await admin.reload();
  await admin.getByRole("cell", { name: "Diterima" }).waitFor();
  await inspect(admin, "sekolah-anggota");
  await admin.setViewportSize(viewports.mobile);
  await inspect(admin, "sekolah-anggota-ponsel");

  // A teacher has no dashboard here, even through a direct address.
  await teacher.goto(`${school}/masuk?lanjut=/anggota`);
  await teacher.getByLabel("Email").fill("guru@example.test");
  await teacher.getByLabel("Kata sandi", { exact: true }).fill(password);
  await teacher.getByRole("button", { name: "Masuk", exact: true }).click();
  await teacher.getByRole("link", { name: "Buka ImajiLearn Guru" }).waitFor();
  assert.equal(await teacher.getByRole("table").count(), 0);
  await admin.context().close();
  await teacher.context().close();
});

test("an invitation for another email offers an account switch", async () => {
  const admin = await open();
  await admin.goto(`${school}/masuk`);
  await admin.getByLabel("Email").fill("kepala@example.test");
  await admin.getByLabel("Kata sandi", { exact: true }).fill(password);
  await admin.getByRole("button", { name: "Masuk", exact: true }).click();
  await admin.waitForURL("**/beranda");
  await admin.goto(`${school}/anggota?undang=1`);
  await admin.getByLabel("Email staf").fill("operator@example.test");
  await admin.getByLabel("Peran").selectOption("OPERATOR");
  await admin.getByLabel("Kirim undangan lewat email").uncheck();
  await admin.getByRole("button", { name: "Buat undangan" }).click();
  const link = await admin.getByLabel("Tautan undangan").inputValue();
  assert.ok(link.startsWith(`${school}/gabung#`));
  await admin.goto(link);
  await admin.getByText("Undangan ini untuk o***@example.test").waitFor();
  await inspect(admin, "sekolah-salah-email");
  await admin.getByRole("button", { name: "Ganti akun" }).click();
  await admin.waitForURL("**/masuk?lanjut=*");
  await admin.context().close();
});
