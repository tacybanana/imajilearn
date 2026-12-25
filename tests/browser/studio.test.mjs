import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import { viewports } from "./browser.mjs";
import { inspect, startStack } from "./stack.mjs";

const pdf = fileURLToPath(new URL("../fixtures/pernapasan.pdf", import.meta.url));
let stack, base, guru, page;

before(async () => {
  // Answers come from the fixture, so no test ever reaches a paid AI service.
  stack = await startStack({ apps: ["guru"], env: { PAYMENTS: "simulation", AI: "fixture" }, browserArgs: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  base = stack.url("guru");
  guru = await stack.signUp("guru", "Ratna Uji", "ratna@example.test");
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
const closed = () => page.locator("dialog").waitFor({ state: "detached" });
const toast = (text) => page.getByRole("status").filter({ hasText: text }).first().waitFor();
const translated = async () => assert.doesNotMatch(await page.locator("body").innerText(), /\b(studio|home|class|projector|nav)\.[a-z][\w.]+/);

step("a teacher without a plan is told so, and nothing is made", async () => {
  await guru.request("POST", "/subjects", { name: "IPAS" }).catch(() => {});
  const id = crypto.randomUUID();
  const refused = await guru.context.request.fetch(`${base}/api/v1/materials`, {
    method: "POST",
    multipart: { id, title: "Udara", text: "Udara ada di sekitar kita." },
    headers: { Origin: base },
  });
  assert.equal(refused.status(), 403);
  assert.equal(stack.sql("select count(*) from materials"), "0");
  const invoice = await guru.request("POST", "/plan/invoices");
  await guru.request("POST", `/invoices/${invoice.id}/simulated-payment`);
});

step("a file is uploaded from the home page and opens as its pages", async () => {
  await page.goto(`${base}/beranda`);
  await page.getByText("Belum ada materi", { exact: false }).first().waitFor();
  await button("Unggah materi").click();
  await dialog()
    .locator("input[type=file]")
    .setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: Buffer.from("bukan materi") });
  await dialog().getByRole("alert").getByText("Pilih file PDF atau TXT.").waitFor();
  await dialog().locator("input[type=file]").setInputFiles(pdf);
  assert.equal(await dialog().getByLabel("Judul materi").inputValue(), "pernapasan");
  await dialog().getByLabel("Judul materi").fill("Sistem Pernapasan");
  await inspect(page, "studio-unggah");
  await dialog().getByRole("button", { name: "Simpan materi" }).click();
  await page.waitForURL(/\/materi\/[\w-]{36}$/);
  await page.getByRole("heading", { name: "Sistem Pernapasan" }).waitFor();
  const first = page.locator("[data-source-page='1'] img");
  await first.waitFor();
  await page.waitForFunction((img) => img.complete && img.naturalWidth > 1000, await first.elementHandle());
  await translated();
  await inspect(page, "studio-materi");
  await button("Bab 3", false).click();
  await page.locator("[data-source-page='1']").waitFor({ state: "detached" });
  assert.equal(await page.locator("[data-source-page]").count(), 1);
});

step("a reading is made from one section and can be taught from", async () => {
  await page.getByRole("link", { name: "Bacaan bergambar" }).click();
  await page.waitForURL(/\/reading$/);
  await button("Buat bacaan").click();
  await dialog().getByRole("button", { name: "Ganti bagian" }).click();
  await dialog().getByRole("button", { name: /Bab 3/ }).click();
  await inspect(page, "studio-buat");
  await dialog().getByRole("button", { name: "Kembali" }).click();
  await dialog().getByRole("button", { name: "Buat bacaan" }).click();
  await page.waitForURL(/hasil=/, { timeout: 30_000 });
  const lesson = page.getByRole("article");
  await lesson.getByRole("heading").first().waitFor();
  await lesson.locator(".reading-illustration img").waitFor();
  await translated();
  await inspect(page, "studio-bacaan");

  await button("Buka pertanyaan untuk kelas").click();
  await dialog().getByText("Resep masakan").click();
  await dialog().getByRole("button", { name: "Kunci jawaban" }).click();
  await inspect(page, "studio-kuis");
  await dialog().getByRole("button", { name: "Lanjut belajar" }).click();
  await closed();

  await button("Mode proyektor").click();
  await page.locator(".classroom-mode").waitFor();
  const fits = await page.evaluate(
    () => document.querySelector(".projector-columns").getBoundingClientRect().height <= document.querySelector(".projector-viewport").clientHeight + 1,
  );
  assert.ok(fits, "the text fits on the projector without scrolling");
  await page.keyboard.press("Escape");
  await page.locator(".classroom-mode").waitFor({ state: "detached" });
});

step("a studio keeps drafts, and a minimized job reports back on another page", async () => {
  await page.goto(`${base}/bacaan`);
  await page.getByRole("link", { name: /Sistem Pernapasan/ }).waitFor();
  await inspect(page, "studio-riwayat");
  await button("Buat bacaan").click();
  await dialog().getByRole("button", { name: "Sistem Pernapasan" }).click();
  await dialog().getByRole("button", { name: /Bab 1/ }).click();
  await inspect(page, "studio-bagian");
  await page.keyboard.press("Escape");
  await closed();
  await button("Draf", false).and(page.locator("[aria-pressed=true]")).waitFor();
  await page.locator(".material-history-cards button").click();
  await dialog().getByRole("button", { name: "Buat bacaan" }).click();
  await dialog().getByRole("button", { name: "Minimalkan" }).click();
  await page.locator(".media-job").waitFor();
  await page.getByRole("link", { name: "Buat media" }).click();
  await page.getByRole("heading", { name: "Materi", exact: true }).waitFor();
  await page.locator(".media-job.is-ready").waitFor({ timeout: 30_000 });
  await inspect(page, "studio-tugas");
  await page.locator(".media-job").getByRole("link", { name: "Buka hasil" }).click();
  await page.waitForURL(/\/bacaan\?hasil=/);
  await page.getByRole("article").waitFor();
  assert.equal(stack.sql("select count(*) from media where status = 'ready'"), "2");
});

step("slides get another picture while the old one stays", async () => {
  await page.goto(`${base}/slide?create=1`);
  await dialog().getByRole("button", { name: "Sistem Pernapasan" }).click();
  await dialog().getByRole("button", { name: /Bab 1/ }).click();
  await dialog().getByRole("button", { name: "Buat slide" }).click();
  await page.waitForURL(/slide\?hasil=/, { timeout: 30_000 });
  const picture = page.locator(".material-slide-image img");
  const before = await picture.getAttribute("src");
  await button("Buat ulang ilustrasi").click();
  await page.getByText("Sisa 2 dari 3").waitFor();
  assert.ok(await picture.isVisible());
  await page.waitForFunction((old) => document.querySelector(".material-slide-image img").getAttribute("src") !== old, before, { timeout: 30_000 });
  await button("Buat ulang ilustrasi").waitFor();
  await translated();
  await inspect(page, "studio-slide");
});

step("a song plays with its lyrics, and can be skipped through", async () => {
  await page.goto(`${base}/lagu?create=1`);
  await dialog().getByRole("button", { name: "Sistem Pernapasan" }).click();
  await dialog().getByRole("button", { name: /Bab 2/ }).click();
  await dialog().getByRole("button", { name: "Buat lagu" }).click();
  await page.waitForURL(/lagu\?hasil=/, { timeout: 30_000 });
  await page.getByText("0:30").waitFor();
  await button("Putar lagu").click();
  await button("Jeda lagu").waitFor();
  await page.locator(".karaoke-line.is-current").waitFor();
  const first = await page.locator(".karaoke-line.is-current").innerText();
  await page.getByRole("slider", { name: "Posisi lagu" }).fill("20");
  await page.waitForFunction((old) => document.querySelector(".karaoke-line.is-current")?.innerText !== old && document.querySelector("audio").currentTime >= 20, first);
  await button("Jeda lagu").click();
  await button("Versi 2").click();
  await button("Lihat seluruh lirik").click();
  await translated();
  await inspect(page, "studio-lagu");
});

step("a model explains its parts, leads into a closer view, and works without WebGL", async () => {
  await page.goto(`${base}/visual?create=1`);
  await dialog().getByRole("button", { name: "Sistem Pernapasan" }).click();
  await dialog().getByRole("button", { name: /Bab 3/ }).click();
  await dialog().getByRole("button", { name: "Buat visual" }).click();
  await page.waitForURL(/visual\?hasil=/, { timeout: 30_000 });
  const address = page.url();
  const explain = async () => {
    await button("Paru-paru").click();
    await page.getByRole("figure").getByRole("status").getByText("Paru-paru", { exact: true }).waitFor();
    await button("Buka alveolus").click();
    await page.locator("[aria-current=location]", { hasText: "Alveolus" }).waitFor();
    await button("Sistem pernapasan").click();
    await page.locator("[aria-current=location]", { hasText: "Sistem pernapasan" }).waitFor();
    // What was chosen before is still chosen.
    await page.locator(".visual-scene-pin[aria-pressed=true]", { hasText: "Paru-paru" }).waitFor();
  };
  await page.locator("canvas.visual-scene-surface").waitFor();
  await explain();
  await translated();
  await inspect(page, "studio-visual");
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(address);
  await page.locator("svg.visual-scene-surface path").first().waitFor();
  await explain();
  await inspect(page, "studio-visual-tanpa-webgl");
});

step("anyone can open the demo", async () => {
  const visitor = await stack.browser.newPage({ viewport: viewports.mobile });
  const problems = [];
  visitor.on("response", (response) => response.status() >= 400 && !response.url().endsWith("/me") && problems.push(response.url()));
  for (const media of ["", "reading", "slides", "song", "visual"]) {
    await visitor.goto(`${base}/demo${media && `?media=${media}`}`);
    await visitor.getByRole("heading").first().waitFor();
    if (media === "visual") await visitor.locator(".visual-caption").waitFor();
    await inspect(visitor, `demo-${media || "sumber"}`);
  }
  assert.deepEqual(problems, []);
  await visitor.close();
});

step("materials can be pinned, moved, archived, and deleted", async () => {
  await page.goto(`${base}/buat-media`);
  const card = page.locator(".material-card");
  await card.getByRole("button", { name: "Sematkan" }).click();
  await card.getByRole("button", { name: "Lepas sematan" }).waitFor();
  await button("Kelola mapel").click();
  await dialog().getByRole("textbox").first().fill("IPAS");
  await dialog()
    .getByRole("button", { name: /Tambah/ })
    .first()
    .click();
  await dialog().getByText("IPAS").first().waitFor();
  await page.keyboard.press("Escape");
  await closed();
  await card.getByRole("button", { name: "Pindahkan materi" }).click();
  await dialog().getByLabel("Mata pelajaran").selectOption({ label: "IPAS" });
  await dialog().getByRole("button", { name: "Pindahkan" }).click();
  await closed();
  await card.waitFor({ state: "detached" });
  await inspect(page, "studio-media");
  await button("IPAS").click();
  await page.waitForURL(/folder=/);
  await card.getByRole("button", { name: "Arsipkan" }).click();
  await toast("Materi diarsipkan");
  await button("Arsip").click();
  await card.getByRole("button", { name: "Hapus materi" }).click();
  await dialog().getByRole("button", { name: "Hapus materi" }).click();
  await toast("dihapus");
  assert.equal(stack.sql("select (select count(*) from materials) + (select count(*) from media)"), "0");
});

step("the studio fits a phone and another account sees nothing of it", async () => {
  const id = crypto.randomUUID();
  await guru.context.request.fetch(`${base}/api/v1/materials`, {
    method: "POST",
    multipart: { id, title: "Udara", text: "Bab 1 Udara\nUdara ada di sekitar kita. Kita menghirup udara setiap saat." },
    headers: { Origin: base },
  });
  await page.setViewportSize(viewports.mobile);
  for (const [name, path] of [
    ["media", "/buat-media"],
    ["materi", `/materi/${id}`],
    ["riwayat", "/bacaan"],
    ["lagu", "/lagu"],
    ["beranda", "/beranda"],
  ]) {
    await page.goto(base + path);
    await page.locator("[aria-busy=true]").first().waitFor({ state: "detached" });
    await inspect(page, `studio-hp-${name}`);
  }
  await page.goto(`${base}/bacaan?create=1`);
  await dialog().getByRole("button", { name: "Udara" }).waitFor();
  await inspect(page, "studio-hp-sumber");

  const other = await stack.signUp("guru", "Guru Lain", "lain@example.test");
  await other.page.goto(`${base}/materi/${id}`);
  await other.page.getByText("tidak ditemukan", { exact: false }).first().waitFor();
});
