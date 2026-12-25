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
  page.setDefaultTimeout(8000);
  return page;
}

test("landing fits every viewport and its media tabs work with the keyboard", async () => {
  for (const [name, viewport] of Object.entries(viewports)) {
    const page = await open(viewport);
    await page.goto(guru);
    await inspect(page, `guru-landing-${name}`);
    await page.getByRole("tab", { name: "Visual interaktif" }).focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.getByRole("tab", { name: "Bacaan" }).getAttribute("aria-selected"), "true");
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
  await page.getByRole("link", { name: "Buat akun" }).click();
  await page.getByLabel("Nama lengkap").fill("Bu Sari Uji");
  await page.getByLabel("Email").fill("sari@example.test");
  await page.getByLabel("Kata sandi", { exact: true }).fill("kata-sandi-uji");
  await page.getByRole("button", { name: "Buat akun" }).click();
  await page.getByRole("heading", { name: "Cek email untuk verifikasi" }).waitFor();
  await inspect(page, "guru-cek-email");

  const old = stack.mailLink("sari@example.test");
  await page.getByRole("button", { name: "Kirim ulang tautan" }).click();
  await page.getByText("Tautan baru terkirim").waitFor();

  const tab = await page.context().newPage();
  await tab.goto(old);
  await tab.getByRole("button", { name: "Verifikasi email" }).click();
  await tab.getByRole("heading", { name: "Tautan tidak berlaku" }).waitFor();
  await tab.goto(stack.mailLink("sari@example.test"));
  await tab.getByRole("button", { name: "Verifikasi email" }).click();
  await tab.waitForURL(`${guru}/akun#bagian`);
  await tab.getByRole("heading", { name: "Profil" }).waitFor();
  await inspect(tab, "guru-akun");

  await tab.getByLabel("Nama lengkap").fill("Sari Dewi");
  await tab.getByRole("button", { name: "Simpan profil" }).click();
  await tab.getByText("Profil tersimpan.").waitFor();
  await tab.getByRole("button", { name: "Keluar" }).click();
  await tab.waitForURL("**/masuk");
  await tab.goto(`${guru}/beranda`);
  await tab.waitForURL("**/masuk?lanjut=*");
  await page.context().close();
});

test("phone: wrong password, reset link and drawer navigation", async () => {
  const page = await open(viewports.mobile);
  await page.goto(`${guru}/masuk`);
  await page.getByLabel("Email").fill("sari@example.test");
  await page.getByLabel("Kata sandi", { exact: true }).fill("salah-sekali");
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await page.getByText("Email atau kata sandi salah.").waitFor();
  await inspect(page, "guru-masuk-ponsel");
  await page.getByRole("link", { name: "Lupa kata sandi" }).click();
  await page.getByLabel("Email").fill("sari@example.test");
  await page.getByRole("button", { name: "Kirim tautan" }).click();
  await page.getByRole("heading", { name: "Cek emailmu" }).waitFor();
  await page.goto(stack.mailLink("sari@example.test"));
  await page.getByLabel("Kata sandi baru").fill("kata-sandi-baru");
  await page.getByRole("button", { name: "Simpan dan masuk" }).click();
  await page.getByRole("heading", { name: "Halo, Sari Dewi" }).waitFor();
  await page.getByRole("button", { name: "Buka menu" }).click();
  await page.waitForTimeout(300);
  await inspect(page, "guru-menu-ponsel");
  await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Akun", exact: true }).click();
  await page.getByRole("heading", { name: "Profil" }).waitFor();
  await page.getByRole("dialog", { name: "Menu" }).waitFor({ state: "hidden" });
  await inspect(page, "guru-akun-ponsel");
  await page.context().close();
});
