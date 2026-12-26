import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { viewports } from "./browser.mjs";
import { inspect, password, startStack } from "./stack.mjs";

let stack, base, guru, page;

before(async () => {
  stack = await startStack({ apps: ["pwa"], env: { PAYMENTS: "simulation", AI: "fixture" } });
  base = stack.url("pwa");
  guru = await stack.signUp("pwa", "Ratna Uji", "ratna@example.test", viewports.mobile);
  page = guru.page;
  const invoice = await guru.request("POST", "/plan/invoices");
  await guru.request("POST", `/invoices/${invoice.id}/simulated-payment`);
  const subject = await guru.request("POST", "/subjects", { name: "IPAS" });
  const now = new Date(Date.now() + 7 * 3600_000);
  const academicYear = now.getUTCFullYear() - (now.getUTCMonth() < 6 ? 1 : 0);
  const room = await guru.request("POST", "/classrooms", { name: "5A", grade: 5, academicYear });
  await guru.request("POST", `/classrooms/${room.id}/students`, {
    version: 1,
    students: ["Ahmad Fauzi", "Bunga Citra"].map((name, index) => ({ name, rollNumber: index + 1, nisn: null })),
  });
  // There are no lessons on Sunday, so the test then looks at Saturday in the schedule instead of the home page.
  await guru.request("POST", "/schedule/slots", {
    subjectId: subject.id,
    className: "5A",
    classroomId: room.id,
    weekday: now.getUTCDay() || 6,
    start: 420,
    end: 490,
    academicYear,
    semester: now.getUTCMonth() < 6 ? 2 : 1,
  });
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
const translated = async () => assert.doesNotMatch(await page.locator("body").innerText(), /\b(pwa|class|studio|home|auth|nav)\.[a-zA-Z][\w.]+/);

step("an installed app keeps its identity, addresses and scope", async () => {
  const manifest = await (await fetch(`${base}/app/manifest.webmanifest`)).json();
  assert.deepEqual([manifest.id, manifest.scope, manifest.start_url, manifest.display], ["/app/", "/app/", "/app/beranda", "standalone"]);
  for (const { src } of manifest.icons) assert.equal((await fetch(base + src)).headers.get("content-type"), "image/png", src);
  const worker = await fetch(`${base}/app/sw.js`);
  assert.match(worker.headers.get("cache-control"), /no-store/);
  assert.equal(worker.headers.get("service-worker-allowed"), "/app/");
  const goesTo = async (path) => (await fetch(base + path, { redirect: "manual" })).headers.get("location");
  assert.equal(await goesTo("/"), "/app/beranda");
  assert.equal(await goesTo("/app"), "/app/beranda");
  assert.equal(await goesTo("/app/buat-media?folder=1"), "/app/materi?folder=1");
  assert.match(await goesTo("/app/materi?buka=00000000-0000-4000-8000-000000000001"), /^\/app\/materi\/00000000-0000-4000-8000-000000000001/);
  assert.equal(await goesTo("/app/materi?jenis=mindmap"), "/app/materi?jenis=visual");
  assert.equal(await goesTo("/app/kelas?kelas=1"), "http://localhost:3101/kelas?kelas=1");
});

step("signing in leads back to the page that was asked for", async () => {
  const visitor = await (await stack.browser.newContext({ viewport: viewports.mobile })).newPage();
  visitor.setDefaultTimeout(25_000);
  await visitor.goto(`${base}/app/absensi`);
  await visitor.waitForURL(/\/app\/masuk\?lanjut=%2Fabsensi/);
  await inspect(visitor, "pwa-masuk");
  assert.match(await visitor.getByRole("link", { name: "Lanjutkan dengan Google" }).getAttribute("href"), /^\/app\/api\/v1\/auth\/google\/start\?surface=pwa/);
  await visitor.getByLabel("Email", { exact: true }).fill("ratna@example.test");
  await visitor.getByLabel("Kata sandi", { exact: true }).fill(password);
  await visitor.getByRole("button", { name: "Masuk", exact: true }).click();
  await visitor.waitForURL(`${base}/app/absensi`);
  await visitor.context().close();
});

step("a lesson is recorded from the phone", async () => {
  await page.goto(`${base}/app/beranda`);
  await page.getByRole("heading", { name: "Ratna Uji" }).waitFor();
  await page.getByText("Belum ada materi").waitFor();
  await translated();
  await inspect(page, "pwa-beranda");
  await page.getByRole("navigation", { name: "Navigasi utama" }).getByRole("link", { name: "Jadwal" }).click();
  if (new Date(Date.now() + 7 * 3600_000).getUTCDay() === 0) await button("Sabtu").click();
  await page.getByText("Belum dicatat").waitFor();
  await inspect(page, "pwa-jadwal");
  await button("Mulai kelas IPAS, kelas 5A").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel(/^Status kehadiran Bunga Citra/).selectOption("S");
  await sheet.getByLabel("Topik / tujuan pembelajaran").fill("Sistem pernapasan");
  await inspect(page, "pwa-sesi");
  await sheet.getByRole("button", { name: "Simpan", exact: true }).click();
  await page.getByText("Tercatat", { exact: true }).waitFor();
  await page.goto(`${base}/app/jurnal`);
  await page.getByText("Sistem pernapasan").waitFor();
  await page.getByText("1 hadir · 1 sakit").waitFor();
  await inspect(page, "pwa-jurnal");
  await translated();
});

step("attendance is corrected and a note is written", async () => {
  await page.goto(`${base}/app/absensi`);
  // On a Sunday the lesson above was Saturday's, and so is its attendance.
  const local = new Date(Date.now() + 7 * 3600_000);
  if (local.getUTCDay() === 0) await page.getByLabel("Tanggal", { exact: true }).fill(new Date(local - 24 * 3600_000).toISOString().slice(0, 10));
  await page.getByLabel(/^Status kehadiran Bunga Citra/).selectOption("H");
  await button("Simpan koreksi").click();
  await page.getByText("Hari tercatat: 1").waitFor();
  await page.getByText("100%", { exact: true }).first().waitFor();
  await inspect(page, "pwa-absensi");
  await translated();
  await page.goto(`${base}/app/catatan`);
  await button("Simpan catatan").click();
  await page.locator("p.field-error").waitFor();
  await page.getByLabel("Murid", { exact: true }).selectOption({ label: "1. Ahmad Fauzi" });
  await page.getByLabel("Isi catatan").fill("Aktif bertanya.");
  await button("Simpan catatan").click();
  await page.locator(".recent-notes").getByText("Aktif bertanya.").waitFor();
  await inspect(page, "pwa-catatan");
  await translated();
  await page.goto(`${base}/app/toolkit`);
  await button("Pilih 1 siswa").click();
  await page.locator(".called li").waitFor();
  await inspect(page, "pwa-toolkit");
});

step("a material is added, opened, moved and deleted", async () => {
  await page.goto(`${base}/app/materi?tambah=1`);
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Judul materi").fill("Daur Air");
  await sheet.getByLabel(/Teks materi/).fill("Air laut menguap karena panas matahari. Uap air menjadi awan.");
  await inspect(page, "pwa-unggah");
  await sheet.getByRole("button", { name: "Simpan materi" }).click();
  await page.waitForURL(/\/app\/materi\/[0-9a-f-]+$/);
  await page.getByText("Air laut menguap").waitFor();
  await inspect(page, "pwa-detail");
  await page.getByRole("link", { name: "Bacaan bergambar" }).click();
  await button("Buat bacaan", false).first().click();
  await inspect(page, "pwa-buat");
  await page.getByRole("dialog").getByRole("button", { name: "Buat bacaan", exact: false }).click();
  await page.waitForURL(/\/reading\?hasil=/, { timeout: 30000 });
  await page.locator("#main").getByText("menguap", { exact: false }).first().waitFor();
  await inspect(page, "pwa-bacaan");

  // A shortcut on the home page picks the kind of media before the material.
  await page.goto(`${base}/app/beranda`);
  await page.getByRole("link", { name: "Slide", exact: true }).click();
  await page.getByRole("link", { name: "Buka Daur Air" }).click();
  await page.waitForURL(/\/slides$/);
  await page.goto(`${base}/app/materi`);
  await button("Kelola Daur Air").click();
  await inspect(page, "pwa-menu");
  await button("Pindahkan mapel").click();
  await page.getByRole("dialog").getByLabel("Mapel").selectOption({ label: "IPAS" });
  await button("Pindahkan").click();
  await page.getByText("Materi dipindahkan.").waitFor();
  await button("IPAS").click();
  await button("Kelola Daur Air").click();
  await button("Hapus materi").click();
  await inspect(page, "pwa-hapus");
  await page.getByRole("dialog").getByRole("button", { name: "Hapus materi" }).click();
  await page.getByText("Belum ada materi").waitFor();
  assert.equal((await guru.request("GET", "/materials")).items.length, 0);
});

step("the studios open without their desktop frame", async () => {
  for (const [path, name] of [
    ["ujian", "pwa-ujian"],
    ["lkpd", "pwa-lkpd"],
    ["slide", "pwa-slide"],
  ]) {
    await page.goto(`${base}/app/${path}`);
    await page.locator("#main").waitFor();
    await page.waitForTimeout(800);
    assert.equal(await page.locator("main").count(), 1, path);
    await inspect(page, name);
    await translated();
  }
});

step("without a connection only the offline page is shown, and nothing private was kept", async () => {
  await page.goto(`${base}/app/beranda`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const kept = await page.evaluate(async () => {
    const urls = [];
    for (const name of await caches.keys()) for (const request of await (await caches.open(name)).keys()) urls.push(new URL(request.url).pathname);
    return urls;
  });
  assert.deepEqual(kept, ["/app/offline.html"]);
  await guru.context.setOffline(true);
  await page.goto(`${base}/app/jurnal`);
  await page.getByRole("heading", { name: "Koneksi terputus" }).waitFor();
  assert.doesNotMatch(await page.locator("body").innerText(), /Ratna|Sistem pernapasan/);
  await inspect(page, "pwa-offline");
  await guru.context.setOffline(false);
  await page.getByRole("link", { name: "Coba lagi" }).click();
  await page.getByRole("heading", { name: "Ratna Uji" }).waitFor();
});

step("signing out closes every page", async () => {
  await page.goto(`${base}/app/akun`);
  await button("Edit profil").click();
  await page.getByRole("dialog").getByLabel("Nama", { exact: true }).fill("Ratna Baru");
  await page.getByRole("dialog").getByRole("button", { name: "Simpan perubahan" }).click();
  await page.getByRole("heading", { name: "Ratna Baru" }).waitFor();
  await inspect(page, "pwa-akun");
  await button("Keluar").click();
  await page.getByRole("dialog").getByRole("button", { name: "Keluar" }).click();
  await page.waitForURL(/\/app\/masuk/);
  await page.goto(`${base}/app/materi`);
  await page.waitForURL(/\/app\/masuk\?lanjut=%2Fmateri/);
  await page.goto(`${base}/app/instal`);
  await page.getByRole("heading", { name: "Instal ImajiLearn" }).waitFor();
  await inspect(page, "pwa-instal");
});
