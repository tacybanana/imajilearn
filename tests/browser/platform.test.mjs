import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { viewports } from "./browser.mjs";
import { inspect, password, startStack } from "./stack.mjs";

const rootId = crypto.randomUUID();
let stack, school, admin;

before(async () => {
  stack = await startStack({ apps: ["school"], env: { PAYMENTS: "simulation", PLATFORM_ADMIN_IDS: rootId } });
  school = stack.url("school");
  admin = await stack.paidSchool("SD Uji Merdeka", "kepala@example.test");
  // The list of Super Admins is read when the API starts, so this account has to get the ID that was announced.
  stack.sql(`insert into accounts (id, email, name, password_hash) select '${rootId}', 'platform@example.test', 'Operator Platform', password_hash from accounts limit 1`);
});
after(() => stack?.stop());

test("a school admin is told that the console does not exist", async () => {
  const { page } = admin;
  await page.goto(`${school}/super-admin`);
  await page.getByRole("heading", { name: "Halaman tidak ditemukan" }).waitFor();
  assert.equal(page.url(), `${school}/super-admin/operasional`);
  assert.doesNotMatch(await page.locator("body").innerText(), /SUPER ADMIN|Operasional/);
});

test("a Super Admin sets limits, and sees each change in the log", async () => {
  const context = await stack.browser.newContext({ viewport: viewports.laptop });
  const page = await context.newPage();
  page.setDefaultTimeout(25_000);
  await page.goto(`${school}/super-admin/operasional`);
  await page.getByLabel("Email", { exact: true }).fill("platform@example.test");
  await page.getByLabel("Kata sandi", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await page.getByRole("heading", { name: "Operasional" }).waitFor();
  assert.match(await page.locator("#income + p").innerText(), /Rp\s?0 · 0 pembayaran/);

  await page.getByRole("button", { name: "Cek saldo Kie.ai" }).click();
  await page.getByText("Kunci Kie.ai belum disetel.").waitFor();
  await page.getByLabel("Estimasi Rupiah per kredit Kie.ai").fill("85.5");
  await page.getByLabel("Panggilan AI per Guru mandiri per hari").fill("15");
  await page.getByRole("button", { name: "Simpan pengaturan AI" }).click();
  await page.getByText("Pengaturan AI diubah").waitFor();

  await page.getByText("SD Uji Merdeka · 1 anggota aktif").click();
  await page.getByLabel("Akun sekolah").fill("1");
  await page.getByRole("button", { name: "Simpan batas" }).click();
  await page.locator(".console-diff", { hasText: "Akun sekolah" }).waitFor();
  await page.locator("#isi").evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await inspect(page, "operasional");
  await page.setViewportSize(viewports.mobile);
  await inspect(page, "operasional-mobile");
  await page.getByRole("button", { name: "Buka menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Operasional" }).waitFor();
  await page.keyboard.press("Escape");
  await page.setViewportSize(viewports.laptop);
  await page.locator("#audit").scrollIntoViewIfNeeded();
  await inspect(page, "operasional-log");

  assert.equal((await admin.request("GET", "/school")).seats.limit, 1);

  stack.api("notices");
  stack.sql("update subscriptions set active_until = now() + interval '3 days'");
  stack.api("notices");
  assert.match(stack.mailLink("kepala@example.test"), /\/langganan$/);
  stack.api("notices");
  assert.throws(() => stack.mailLink("kepala@example.test"));
  stack.api("sweep");
});
