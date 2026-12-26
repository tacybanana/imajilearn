import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import QRCode from "qrcode";
import { viewports } from "./browser.mjs";
import { inspect, startStack } from "./stack.mjs";

const card = "0123456789abcdef0123456789abcdef";
const temp = mkdtempSync(join(tmpdir(), "imajilearn-camera-"));
let stack;
let school;
let guru;

/** Writes one grey video frame holding a QR code, which Chromium plays as its camera. */
function fakeCamera(value) {
  const { size, data } = QRCode.create(value).modules;
  const width = 640;
  const height = 480;
  const cell = Math.floor(400 / size);
  const luma = Buffer.alloc(width * height, 235);
  for (let y = 0; y < size * cell; y++) {
    for (let x = 0; x < size * cell; x++) {
      if (data[Math.floor(y / cell) * size + Math.floor(x / cell)]) luma[(y + 40) * width + x + 120] = 16;
    }
  }
  const file = join(temp, "camera.y4m");
  writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${width} H${height} F10:1 Ip A1:1 C420jpeg\nFRAME\n`), luma, Buffer.alloc((width * height) / 2, 128)]));
  return file;
}

before(async () => {
  stack = await startStack({
    apps: ["guru", "school"],
    env: { PAYMENTS: "simulation" },
    browserArgs: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${fakeCamera(`ILK:${card}`)}`],
  });
  school = stack.url("school");
  guru = stack.url("guru");
});
after(async () => {
  await stack?.stop();
  rmSync(temp, { recursive: true, force: true });
});

test("an admin builds a class and timetable, and the teacher records attendance during the lesson", async () => {
  const admin = await stack.paidSchool("SD Uji Merdeka", "kepala@example.test");
  const teacher = await stack.joinSchool(admin, "Ratna Dewi", "ratna@example.test");
  await stack.joinSchool(admin, "Yusuf Hadi", "yusuf@example.test");

  const a = admin.page;
  const openClass = async (name) => a.getByLabel("Pilih kelas").selectOption({ label: await a.getByRole("option", { name: new RegExp(`^${name} · 20`) }).textContent() });
  await a.goto(`${school}/kelas-resmi`);
  await a.getByText("Belum ada kelas resmi.").waitFor();
  for (const name of ["4A", "5A"]) {
    await a.getByLabel("Nama kelas").fill(name);
    await a.getByRole("button", { name: "Buat kelas" }).click();
    await a.getByRole("heading", { name, exact: true }).waitFor();
  }
  await a.getByLabel("Guru yang ditugaskan").selectOption({ label: "Ratna Dewi" });
  const assigned = a.waitForResponse((r) => r.request().method() === "PUT" && r.ok());
  await a.getByRole("button", { name: "Simpan penugasan" }).click();
  await assigned;
  for (const [index, name] of ["Aisyah Putri", "Bima Saputra", "Citra Lestari", "Dimas Pratama"].entries()) {
    await a.getByRole("button", { name: "Tambah siswa" }).click();
    await a.getByLabel("Nama siswa").fill(name);
    await a.getByLabel("Nomor absen").fill(String(index + 1));
    await a.getByRole("button", { name: "Simpan siswa" }).click();
    await a.getByRole("rowheader", { name }).waitFor();
  }
  await a.getByRole("button", { name: "Ubah Dimas Pratama" }).click();
  await a.getByLabel("Status").selectOption("no");
  await a.getByRole("button", { name: "Simpan siswa" }).click();
  await a.getByRole("cell", { name: "Tidak aktif" }).waitFor();
  await inspect(a, "resmi-siswa");

  await a.getByRole("link", { name: "Cetak kartu presensi" }).click();
  await a.getByRole("button", { name: "Siapkan kartu" }).click();
  await a.getByRole("img", { name: "Kartu presensi Aisyah Putri" }).waitFor();
  assert.equal(await a.getByRole("img", { name: "Kartu presensi Dimas Pratama" }).count(), 0);
  await inspect(a, "resmi-kartu");
  await a.emulateMedia({ media: "print" });
  await inspect(a, "resmi-kartu-cetak");
  await a.emulateMedia({ media: "screen" });
  await a.getByLabel("Lembar cetak").selectOption("pass");
  const pass = await a.getByRole("listitem").filter({ hasText: "Bima Saputra" }).locator("code").textContent();
  await a.getByRole("link", { name: "Kembali ke Kelas Resmi" }).click();

  // The same teacher in two classes at once is refused, then fixed.
  await a.goto(`${school}/kalender`);
  const today = new Intl.DateTimeFormat("id-ID", { weekday: "long", timeZone: "Asia/Jakarta" }).format(new Date());
  const fill = async (kelas, teacherName, start, end) => {
    await a.getByLabel("Kelas", { exact: true }).selectOption({ label: kelas });
    await a.getByLabel("Guru").selectOption({ label: teacherName });
    await a.getByLabel("Mata pelajaran").fill("IPAS");
    await a.getByLabel("Hari", { exact: true }).selectOption({ label: today });
    await a.getByLabel("Mulai").fill(start);
    await a.getByLabel("Selesai").fill(end);
    await a.getByRole("button", { name: "Masukkan ke draf" }).click();
  };
  await a.getByRole("button", { name: "Tambah pelajaran" }).click();
  await fill("5A", "Ratna Dewi", "00:00", "23:59");
  await a.getByRole("button", { name: "Tambah pelajaran" }).click();
  await fill("4A", "Ratna Dewi", "08:00", "09:00");
  await a.getByRole("button", { name: "Terbitkan jadwal" }).click();
  await a.locator(".notice-danger").waitFor();
  await inspect(a, "resmi-jadwal-bentrok");
  await a.getByRole("row").filter({ hasText: "08:00–09:00" }).getByRole("button", { name: "Ubah" }).click();
  await fill("4A", "Yusuf Hadi", "08:00", "09:00");
  await a.getByRole("button", { name: "Terbitkan jadwal" }).click();
  await a.getByRole("cell", { name: "Yusuf Hadi" }).nth(1).waitFor();
  await inspect(a, "resmi-jadwal");
  await a.setViewportSize(viewports.mobile);
  await inspect(a, "resmi-jadwal-ponsel");
  await a.goto(`${school}/kelas-resmi`);
  await openClass("5A");
  await a.getByRole("rowheader", { name: "Aisyah Putri" }).waitFor();
  await inspect(a, "resmi-siswa-ponsel");
  await a.setViewportSize(viewports.laptop);

  const t = teacher.page;
  await t.goto(`${guru}/beranda`);
  await t.getByRole("link", { name: "Jadwal" }).click();
  await t.getByRole("link", { name: "Presensi 5A" }).waitFor();
  await inspect(t, "resmi-guru-jadwal");
  await t.getByRole("link", { name: "Presensi 5A" }).click();
  await t.getByText("IPAS · 00:00–23:59 WIB").waitFor();

  const row = (name) => t.locator(".panel-list li").filter({ hasText: name });
  stack.sql(`update official_students set card_code = '${card}' where name = 'Aisyah Putri'`);
  await t.getByRole("button", { name: "Isi H/S/I/A manual" }).click();
  await t.getByLabel("Citra Lestari").selectOption("S");
  await inspect(t, "resmi-manual");
  await t.getByRole("button", { name: "Simpan presensi manual" }).click();
  await row("Citra Lestari").getByText("Sakit").waitFor();
  await t.getByRole("button", { name: "Buka kamera" }).click();
  await t.getByText("Aisyah Putri · Hadir tercatat").waitFor();
  await inspect(t, "resmi-pindai");
  await t.getByRole("button", { name: "Tutup kamera" }).click();
  await t.getByLabel("Kode kartu siswa").fill("bukan-kartu-siswa");
  await t.getByLabel("Kode kartu siswa").press("Enter");
  await t.getByText("Kode tidak cocok dengan siswa aktif di kelas ini.").waitFor();

  // Reading the drawn code would test the QR library, so the token comes from the response instead.
  const opened = t.waitForResponse((r) => r.url().endsWith("/attendance/session") && r.request().method() === "POST");
  await t.getByRole("button", { name: "Tampilkan QR 5 menit" }).click();
  const { token } = await (await opened).json();
  await t.getByRole("img", { name: "QR presensi sesi kelas" }).waitFor();
  await inspect(t, "resmi-qr");

  const student = await (await stack.browser.newContext({ viewport: viewports.mobile })).newPage();
  student.setDefaultTimeout(25_000);
  await student.goto(`${guru}/presensi-kelas`);
  // The fake camera shows a student card, which is not a session.
  await student.getByRole("button", { name: "Buka kamera" }).click();
  await student.getByText("Arahkan kamera ke QR sesi dari guru.").waitFor();
  await student.goto(`${guru}/presensi-kelas#sesi=${token}`);
  const claim = async () => {
    await student.getByLabel("Kode pribadi dari sekolah").fill(pass);
    await student.getByRole("button", { name: "Catat hadir" }).click();
  };
  await claim();
  await student.getByText("Kehadiran tercatat.").waitFor();
  await inspect(student, "resmi-hadir");
  await claim();
  await student.getByText("Kehadiran sudah tercatat.").waitFor();
  await row("Bima Saputra").getByText("Hadir").waitFor();
  await t.getByRole("button", { name: "Tutup sesi" }).click();
  await t.getByRole("button", { name: "Tampilkan QR 5 menit" }).waitFor();
  await claim();
  await student.getByText("Sesi presensi sudah berakhir.").waitFor();
  await t.setViewportSize(viewports.mobile);
  await inspect(t, "resmi-presensi-ponsel");
  await t.setViewportSize(viewports.laptop);

  await t.getByRole("link", { name: "Koreksi H/S/I/A di Kelas Resmi" }).click();
  await t.getByLabel("Jenis catatan").selectOption("GRADE");
  await t.getByLabel("Mapel dan penilaian").fill("Kuis daur air");
  await t.getByLabel("Nilai Aisyah Putri").fill("87.5");
  await t.getByLabel("Nilai Bima Saputra").fill("90");
  await t.getByRole("button", { name: "Simpan catatan" }).click();
  await t.getByText("Dicatat oleh Ratna Dewi").waitFor();
  await inspect(t, "resmi-nilai");
  await t.getByLabel("Pilih catatan").selectOption("");
  await t.getByLabel("Jenis catatan").selectOption("JOURNAL");
  await t.getByLabel("Topik").fill("Daur air");
  await t.getByLabel("Kegiatan pembelajaran").fill("Siswa mengamati embun di gelas dingin.");
  await t.getByRole("button", { name: "Simpan catatan" }).click();
  await t
    .getByLabel("Pilih catatan")
    .getByRole("option", { name: /Jurnal · Daur air/ })
    .waitFor({ state: "attached" });
  const attendance = await t
    .getByLabel("Pilih catatan")
    .getByRole("option", { name: /Presensi/ })
    .getAttribute("value");
  await t.getByLabel("Pilih catatan").selectOption(attendance);
  await t.getByLabel("Presensi Citra Lestari").selectOption("I");
  await t.getByRole("button", { name: "Simpan catatan" }).click();
  await t.waitForResponse((r) => r.url().includes("/attendance") && r.request().method() === "GET");

  // The admin reads the same records and downloads them, without any way to change them.
  await a.goto(`${school}/kelas-resmi`);
  await openClass("5A");
  await a.getByLabel("Pilih catatan").selectOption(attendance);
  await a.getByRole("cell", { name: "Izin" }).waitFor();
  assert.equal(await a.getByRole("button", { name: "Simpan catatan" }).count(), 0);
  await inspect(a, "resmi-catatan");
  stack.sql("update subscriptions set active_until = now() - interval '1 day'");
  await a.goto(`${school}/kelas-resmi`);
  await a.getByRole("heading", { name: "Masa cadangan" }).waitFor();
  assert.equal(await a.getByRole("button", { name: "Buat kelas" }).count(), 0);
  const download = a.waitForEvent("download");
  await a.getByRole("button", { name: "Unduh kelas resmi (.xlsx)" }).click();
  assert.match((await download).suggestedFilename(), /^Arsip_Sekolah_.*\.xlsx$/);
  await inspect(a, "resmi-cadangan");
});

test("a teacher who only has a lesson sees attendance, and one without a class sees neither", async () => {
  const admin = await stack.paidSchool("SD Uji Dua", "kepala2@example.test");
  const lessonOnly = await stack.joinSchool(admin, "Pak Jadwal", "jadwal@example.test", "TEACHER", viewports.mobile);
  const idle = await stack.joinSchool(admin, "Bu Tamu", "tamu@example.test");
  const operator = await stack.joinSchool(admin, "Operator Uji", "operator@example.test", "OPERATOR");
  const kelas = await admin.request("POST", "/school/classes", { name: "6B" });
  await admin.request("POST", `/school/classes/${kelas.id}/students`, { students: [{ name: "Eka", rollNumber: 1 }] });
  const { membershipId } = await lessonOnly.request("GET", "/school");
  await admin.request("PUT", "/school/timetable/draft", {
    version: 0,
    daysOff: [],
    lessons: [{ classId: kelas.id, teacherId: membershipId, weekday: 1, start: 420, end: 455, subject: "PJOK" }],
  });
  await admin.request("POST", "/school/timetable/publication", { version: 1 });

  await lessonOnly.page.goto(`${guru}/kelas/presensi-resmi?kelas=${kelas.id}`);
  await lessonOnly.page.getByText("1. Eka").waitFor();
  assert.equal(await lessonOnly.page.getByRole("link", { name: /Koreksi/ }).count(), 0);
  await lessonOnly.page.goto(`${guru}/kelas-resmi?kelas=${kelas.id}`);
  await lessonOnly.page.getByText("Belum ada kelas yang ditugaskan kepadamu.").waitFor();
  await assert.rejects(lessonOnly.request("GET", `/school/classes/${kelas.id}/journals`), /403/);
  await idle.page.goto(`${guru}/kelas/presensi-resmi?kelas=${kelas.id}`);
  await idle.page.getByText("Belum ada kelas yang ditugaskan.").waitFor();
  await assert.rejects(idle.request("GET", `/school/classes/${kelas.id}`), /404/);

  await operator.page.goto(`${school}/kalender`);
  await operator.page.getByText("PJOK").waitFor();
  assert.equal(await operator.page.getByRole("button", { name: /Tambah pelajaran|Terbitkan/ }).count(), 0);
  await operator.page.goto(`${school}/kelas-resmi`);
  await operator.page.getByRole("rowheader", { name: "Eka" }).waitFor();
  assert.equal(await operator.page.getByRole("button", { name: /Buat kelas|Tambah siswa|Unduh/ }).count(), 0);
  await assert.rejects(operator.request("GET", "/school/archive?format=json"), /403/);
});
