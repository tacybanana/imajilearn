import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { viewports } from "./browser.mjs";
import { inspect, startStack } from "./stack.mjs";

const examId = crypto.randomUUID();
const exam = {
  type: "daily",
  semester: 1,
  minutes: 60,
  difficulty: "easy",
  counts: { multipleChoice: 1, shortAnswer: 1, essay: 0 },
  summary: "RAHASIA GURU",
  header: { subject: "IPAS", grade: "5", minutes: "60" },
  questions: [
    { form: "multipleChoice", prompt: "Apa organ utama pernapasan?", options: ["Paru-paru", "Jantung", "Lambung", "Ginjal"], answer: "A" },
    { form: "shortAnswer", prompt: "Di mana gas bertukar?", options: [], answer: "Alveolus" },
  ].map((question, index) => ({
    id: `q${index}`,
    difficulty: "easy",
    explanation: "Ada di materi.",
    rubric: "",
    level: "C1",
    indicator: "Menyebut organ",
    topic: "Pernapasan",
    outcome: "",
    score: 50,
    ...question,
  })),
};
let stack, school, guru, admin, operator, ratna, yusuf;

before(async () => {
  stack = await startStack({ apps: ["guru", "school"], env: { PAYMENTS: "simulation" } });
  school = stack.url("school");
  guru = stack.url("guru");
  admin = await stack.paidSchool("SD Uji Merdeka", "kepala@example.test");
  operator = await stack.joinSchool(admin, "Sari Kusuma", "sari@example.test", "OPERATOR");
  ratna = await stack.joinSchool(admin, "Ratna Dewi", "ratna@example.test");
  yusuf = await stack.joinSchool(admin, "Yusuf Hadi", "yusuf@example.test");
  const me = await ratna.request("GET", "/me");
  const { membershipId } = await ratna.request("GET", "/school");
  stack.sql(`insert into documents (id, account_id, kind, title, subject, grade, body, status, generated_at)
    values ('${examId}', '${me.id}', 'exam', 'Ulangan Paru-paru', 'IPAS', 5, $j$${JSON.stringify(exam)}$j$, 'ready', now())`);
  for (const [name, size, value] of [
    ["5A", 6, 82],
    ["5B", 3, 40],
  ]) {
    const { id } = await admin.request("POST", "/school/classes", { name, homeroomId: membershipId });
    stack.sql(`insert into official_students (id, class_id, name, roll_number) select gen_random_uuid(), '${id}', 'Siswa ' || i, i from generate_series(1, ${size}) i;
      with x as (insert into official_assessments (id, class_id, day, title, recorded_by) values (gen_random_uuid(), '${id}', (now() at time zone 'Asia/Jakarta')::date, 'Ulangan IPAS', '${membershipId}') returning id)
        insert into official_scores (assessment_id, student_id, value) select x.id, s.id, ${value} from x, official_students s where s.class_id = '${id}';
      insert into official_attendance (class_id, student_id, day, status, source, recorded_by) select '${id}', id, (now() at time zone 'Asia/Jakarta')::date, 'H', 'manual', '${membershipId}' from official_students where class_id = '${id}'`);
  }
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

const button = (page, name, exact = true) => page.getByRole("button", { name, exact });

/** Photographs a screen at both sizes. */
async function shoot(page, name) {
  await inspect(page, name);
  await page.setViewportSize(viewports.mobile);
  await inspect(page, `${name}-mobile`);
  await page.setViewportSize(viewports.laptop);
}

step("a teacher submits an exam from the studio", async () => {
  const { page } = ratna;
  await page.goto(`${guru}/ujian?hasil=${examId}`);
  await button(page, "Ajukan ke Sekolah").click();
  await page.getByRole("dialog").getByText("SD Uji Merdeka").waitFor();
  await inspect(page, "ajukan");
  await button(page, "Ajukan").click();
  await page.getByText("Berhasil diajukan ke sekolah").waitFor();
  await button(page, "Selesai").click();
  assert.equal((await ratna.request("GET", "/school/submissions")).items.length, 1);
});

step("the admin reads the frozen copy and shares a note", async () => {
  const { page } = admin;
  await page.goto(`${school}/supervisi`);
  await page.getByRole("tab", { name: "Perangkat diajukan" }).click();
  await shoot(page, "supervisi-daftar");
  await button(page, "Buka Ulangan Paru-paru").click();
  await page.getByText("Apa organ utama pernapasan?").waitFor();
  await page.getByText("Alveolus").waitFor();
  assert.doesNotMatch(await page.locator("main").innerText(), /RAHASIA/);
  await shoot(page, "supervisi-isi");
  await page.getByRole("tab", { name: "Kisi-kisi" }).click();
  await page.getByText("Menyebut organ").first().waitFor();
  assert.equal(await button(page, "Tarik Pengajuan").count(), 0);

  await page.getByRole("tab", { name: "Catatan supervisi" }).click();
  await page.getByLabel("Guru", { exact: true }).selectOption({ label: "Ratna Dewi" });
  await page.getByLabel("Perangkat yang dibahas (opsional)").selectOption({ label: "Ulangan Paru-paru" });
  await page.getByLabel("Temuan").fill("Tujuan pembelajaran jelas.");
  await page.getByLabel("Tindak lanjut (opsional)").fill("Tambahkan soal penalaran.");
  await button(page, "Simpan draf").click();
  await page.locator(".badge", { hasText: "Draf, hanya kepala sekolah" }).waitFor();
  assert.equal((await ratna.request("GET", "/school/notes")).items.length, 0);
  await button(page, "Bagikan ke guru").click();
  await page.locator(".badge", { hasText: "Dibagikan" }).waitFor();
  await shoot(page, "supervisi-catatan");
});

step("the teacher answers the note in the Guru app", async () => {
  const { page } = ratna;
  await page.goto(`${guru}/beranda`);
  await page.locator(".account-menu summary").click();
  await page.getByRole("link", { name: "Supervisi" }).click();
  await page.getByText("Tujuan pembelajaran jelas.").waitFor();
  await page.getByLabel("Tanggapan (opsional)").fill("Baik, akan saya tambah.");
  await shoot(page, "guru-supervisi");
  await button(page, "Tandai sudah dibaca").click();
  await page.locator(".badge", { hasText: "Sudah dibaca guru" }).waitFor();
  assert.equal(await button(page, "Simpan draf").count(), 0);
  assert.equal((await yusuf.request("GET", "/school/notes")).items.length, 0);
});

step("work shared in the library becomes a colleague's own copy", async () => {
  const { page } = ratna;
  await page.goto(`${guru}/pustaka`);
  await page.getByText("Belum ada perangkat di pustaka sekolah.").waitFor();
  await button(page, "Bagikan Perangkat").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Jenis").selectOption({ label: "Ujian" });
  await dialog.getByLabel("Perangkat", { exact: true }).selectOption({ label: "Ulangan Paru-paru" });
  await dialog.getByLabel("Keterangan (opsional)").fill("Untuk kelas 5.");
  await inspect(page, "pustaka-bagikan");
  await dialog.getByRole("checkbox").check();
  await button(page, "Bagikan ke Sekolah").click();
  await page.getByRole("heading", { name: "Ulangan Paru-paru" }).waitFor();

  const other = yusuf.page;
  await other.goto(`${guru}/pustaka`);
  await button(other, "Pakai di Akun Saya").click();
  await other.getByText("Ulangan Paru-paru tersimpan sebagai Ujian baru di akun Anda.").waitFor();
  assert.equal(await button(other, "Cabut dari Pustaka").count(), 0);
  assert.equal((await yusuf.request("GET", "/exams")).items.length, 1);

  await admin.page.goto(`${school}/pustaka`);
  await admin.page.getByText("Apa organ utama pernapasan?").waitFor();
  await shoot(admin.page, "pustaka");
  await button(admin.page, "Cabut dari Pustaka").click();
  await admin.page.getByRole("dialog").getByRole("button", { name: "Cabut dari Pustaka" }).click();
  await admin.page.getByText("Perangkat dicabut dari pustaka.").waitFor();
  assert.equal((await yusuf.request("GET", "/exams")).items.length, 1);
});

step("monitoring shows figures without small groups", async () => {
  const { page } = admin;
  await page.goto(`${school}/pemantauan`);
  await page.getByText("1 kelompok dengan kurang dari 5 siswa").waitFor();
  assert.match(await page.locator(".review-panel").innerText(), /82 rata-rata dari 6 nilai/);
  await shoot(page, "pemantauan");
  await page.getByRole("tab", { name: "Kehadiran kelas" }).click();
  await page.getByText("rata-rata kehadiran dari 6 siswa").waitFor();
  await page.getByRole("tab", { name: "Kesiapan guru" }).click();
  await button(page, "Buka Ratna Dewi").click();
  await page.getByRole("heading", { name: "Ratna Dewi" }).waitFor();
  await inspect(page, "pemantauan-guru");
});

step("a report is locked by the admin and downloaded by the operator", async () => {
  const { page } = admin;
  await page.goto(`${school}/laporan`);
  await button(page, "Buat laporan").click();
  await button(page, "Buat draf").click();
  await page.getByText("Draf, belum dikunci").waitFor();
  await shoot(page, "laporan-draf");
  await page.getByLabel("Judul").fill("Laporan Kesiapan Guru");
  await button(page, "Kunci laporan").click();
  await page.getByRole("dialog").getByRole("button", { name: "Kunci laporan" }).click();
  await button(page, "Unduh .xlsx").waitFor();
  await page.locator(".document-title").getByText("Laporan Kesiapan Guru").waitFor();
  await shoot(page, "laporan-kunci");
  await page.locator(".document").scrollIntoViewIfNeeded();
  await inspect(page, "laporan-dokumen");

  await operator.page.goto(`${school}/laporan`);
  const [file] = await Promise.all([operator.page.waitForEvent("download"), button(operator.page, "Unduh .xlsx").click()]);
  assert.match(file.suggestedFilename(), /^Laporan.*\.xlsx$/);
  await button(operator.page, "Buat laporan").click();
  await operator.page.getByLabel("Judul").fill("Draf operator");
  await button(operator.page, "Buat draf").click();
  await operator.page.getByRole("heading", { name: "Draf operator" }).first().waitFor();
  assert.equal(await button(operator.page, "Kunci laporan").count(), 0);
});

step("the letterhead is kept in this browser and printed", async () => {
  const { page } = admin;
  await button(page, "Atur Kop & Watermark").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Pemerintah daerah atau yayasan").fill("YAYASAN UJI");
  await dialog.getByLabel("Nama kepala sekolah (opsional)").fill("Kepala Uji");
  const picture = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 60;
    canvas.getContext("2d").fillRect(0, 0, 60, 60);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await dialog.getByLabel("Logo Kanan (Sekolah): pilih gambar").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from(picture, "base64") });
  await button(page, "Hapus Logo Kanan (Sekolah)").waitFor();
  await shoot(page, "kop");
  await dialog.getByRole("button", { name: "Tutup dialog" }).click();
  await page.reload();
  await page.locator(".document .letterhead").getByText("YAYASAN UJI").waitFor();
  await page.emulateMedia({ media: "print" });
  assert.ok(await page.locator(".watermark-page").isVisible());
  assert.ok(!(await page.locator(".sidebar").isVisible()));
  await inspect(page, "laporan-cetak");
  await page.emulateMedia({ media: "screen" });
});

step("a teacher withdraws a submission, and only the locked report survives the plan", async () => {
  const { page } = ratna;
  await page.goto(`${guru}/supervisi`);
  await page.getByRole("tab", { name: "Perangkat diajukan" }).click();
  await button(page, "Buka Ulangan Paru-paru").click();
  await button(page, "Tarik Pengajuan").click();
  await page.getByRole("dialog").getByRole("button", { name: "Tarik Pengajuan" }).click();
  await page.locator(".badge", { hasText: "Ditarik" }).waitFor();
  assert.equal((await admin.request("GET", "/school/submissions")).items.length, 0);

  stack.sql("update subscriptions set active_until = now() - interval '1 day' where school_id is not null");
  await admin.page.goto(`${school}/laporan`);
  await admin.page.getByText("Masa cadangan").waitFor();
  await button(admin.page, "Unduh .xlsx").waitFor();
  assert.equal(await button(admin.page, "Buat laporan").count(), 0);
  await operator.page.goto(`${school}/laporan`);
  await operator.page.getByText("Paket sekolah berakhir").waitFor();
});
