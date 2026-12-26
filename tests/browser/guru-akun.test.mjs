import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { viewports } from "./browser.mjs";
import { inspect, startStack } from "./stack.mjs";

let stack;
let guru;
before(async () => {
  stack = await startStack({ apps: ["guru"] });
  guru = stack.url("guru");
});
after(() => stack?.stop());

async function open(viewport = viewports.laptop) {
  const context = await stack.browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(25_000);
  return page;
}

test("landing fits every viewport and its media tabs work with the keyboard", async () => {
  for (const [name, viewport] of Object.entries(viewports)) {
    const page = await open(viewport);
    await page.goto(guru);
    await inspect(page, `guru-landing-${name}`);
    assert.doesNotMatch(await page.locator("body").innerText(), /\blanding\.\w+/, "a text key without a translation");
    await page.getByRole("tab", { name: "Visual interaktif" }).click();
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.getByRole("tab", { name: "LKPD dan ujian" }).getAttribute("aria-selected"), "true");
    await page.getByRole("tab", { name: "Visual interaktif" }).click();
    await inspect(page, `guru-media-${name}`);
    await page.context().close();
  }
});

test("a protected page survives sign-up and email verification in a new tab", async () => {
  const page = await open();
  await page.goto(`${guru}/akun#bagian`);
  await page.waitForURL("**/masuk?lanjut=*");
  await inspect(page, "guru-masuk");
  await page.getByRole("link", { name: "Daftar", exact: true }).click();
  await page.getByLabel("Nama").fill("Bu Sari Uji");
  await page.getByLabel("Email").fill("sari@example.test");
  await page.getByLabel("Kata sandi", { exact: true }).fill("kata-sandi-uji");
  await page.getByRole("button", { name: "Buat akun" }).click();
  await page.getByRole("heading", { name: "Verifikasi email" }).waitFor();
  await inspect(page, "guru-cek-email");

  const old = stack.mailLink("sari@example.test");
  await page.getByRole("button", { name: "Kirim ulang email" }).click();
  await page.getByText("Email verifikasi dikirim.").waitFor();

  const tab = await page.context().newPage();
  await tab.goto(old);
  await tab.getByRole("button", { name: "Konfirmasi email" }).click();
  await tab.getByText("Tautan sudah dipakai atau kedaluwarsa.").waitFor();
  await tab.goto(stack.mailLink("sari@example.test"));
  await tab.getByRole("button", { name: "Konfirmasi email" }).click();
  await tab.waitForURL(`${guru}/akun#bagian`);
  await tab.getByRole("heading", { name: "Pengaturan akun" }).waitFor();
  await inspect(tab, "guru-akun");

  await tab.getByLabel("Nama").fill("Sari Dewi");
  await tab.getByRole("button", { name: "Simpan perubahan" }).click();
  await tab.getByText("Profil disimpan.").waitFor();
  await tab.locator("summary").click();
  await inspect(tab, "guru-menu-akun");
  await tab.evaluate(() => localStorage.setItem("imajilearn-grades:uji", "{}"));
  await tab.getByRole("button", { name: "Keluar" }).click();
  await tab.waitForURL("**/masuk");
  assert.deepEqual(await tab.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("imajilearn-"))), []);
  await tab.goto(`${guru}/beranda`);
  await tab.waitForURL("**/masuk?lanjut=*");
  await page.context().close();
});

test("a link opened on another device asks for the password, and connecting Google does too", async () => {
  const browser = await stack.browser.newContext({ viewport: { width: 1280, height: 800 } });
  const registered = await browser.request.fetch(`${guru}/api/v1/auth/register`, {
    method: "POST",
    data: { name: "Bu Dewi Uji", email: "dewi@example.test", password: "kata-sandi-uji" },
    headers: { Origin: guru },
  });
  assert.ok(registered.ok());
  const link = stack.mailLink("dewi@example.test");
  await browser.close();

  const context = await stack.browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.setDefaultTimeout(25_000);
  await page.goto(link);
  await page.getByRole("button", { name: "Konfirmasi email" }).click();
  await page.getByText("Masukkan kata sandi yang kamu buat saat mendaftar.").waitFor();
  await inspect(page, "guru-verifikasi-perangkat-lain");
  await page.getByLabel("Kata sandi", { exact: true }).fill("bukan-ini");
  await page.getByRole("button", { name: "Konfirmasi email" }).click();
  await page.getByText("Kata sandi berbeda dari yang dibuat saat mendaftar.").waitFor();
  await page.getByLabel("Kata sandi", { exact: true }).fill("kata-sandi-uji");
  await page.getByRole("button", { name: "Konfirmasi email" }).click();
  await page.waitForURL("**/beranda");

  // Google leads back here when somebody cancels, which opens the right section.
  await page.goto(`${guru}/akun?galat=dibatalkan`);
  await page.getByRole("button", { name: "Hubungkan Google" }).click();
  const dialog = page.getByRole("dialog");
  await inspect(page, "guru-hubungkan-google");
  await dialog.getByLabel("Kata sandi saat ini").fill("salah-sekali");
  await dialog.getByRole("button", { name: "Lanjutkan dengan Google" }).click();
  await dialog.getByText("Kata sandi saat ini salah.").waitFor();
  // This stack has no Google credentials, so the right password gets as far as Google.
  await dialog.getByLabel("Kata sandi saat ini").fill("kata-sandi-uji");
  await dialog.getByRole("button", { name: "Lanjutkan dengan Google" }).click();
  await dialog.getByText("Google belum dapat dihubungi.").waitFor();
  await context.close();
});

test("phone: wrong password, reset link and menu", async () => {
  const page = await open(viewports.mobile);
  await page.goto(`${guru}/masuk`);
  await page.getByLabel("Email").fill("sari@example.test");
  await page.getByLabel("Kata sandi", { exact: true }).fill("salah-sekali");
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await page.getByText("Email atau kata sandi salah.").waitFor();
  await inspect(page, "guru-masuk-ponsel");
  await page.getByRole("link", { name: "Lupa kata sandi" }).click();
  // The sign-in page has an email field too.
  await page.waitForURL("**/lupa-sandi");
  await page.getByLabel("Email").fill("sari@example.test");
  await page.getByRole("button", { name: "Kirim tautan" }).click();
  await page.getByRole("heading", { name: "Cek emailmu" }).waitFor();
  await page.goto(stack.mailLink("sari@example.test"));
  await page.getByLabel("Kata sandi baru").fill("kata-sandi-baru");
  await page.getByRole("button", { name: "Simpan dan masuk" }).click();
  await page.getByRole("heading", { name: "Sari Dewi" }).waitFor();
  await page.getByRole("button", { name: "Perluas menu" }).click();
  await page.waitForTimeout(300);
  await inspect(page, "guru-menu-ponsel");
  await page.getByRole("button", { name: "Tutup menu" }).click({ position: { x: 370, y: 600 } });
  await page.locator("summary").click();
  await page.getByRole("link", { name: "Profil" }).click();
  await page.getByRole("heading", { name: "Pengaturan akun" }).waitFor();
  await inspect(page, "guru-akun-ponsel");
  await page.context().close();
});
