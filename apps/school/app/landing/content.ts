export const register = "/daftar?lanjut=%2Fbaru";

export const sections = [
  ["tentang", "Tentang"],
  ["platform", "Platform"],
  ["cakupan", "Cakupan"],
  ["sekolah", "Sekolah"],
  ["skenario", "Skenario"],
  ["harga", "Harga"],
  ["faq", "FAQ"],
] as const;

export const needs = [
  {
    school: "TK Melati",
    role: "Kepala Sekolah",
    count: "1",
    unit: "jadwal resmi untuk satu semester",
    detail: "Benturan guru, kelas, dan ruang ditolak",
    need: "Saya ingin guru melihat jadwal yang sama dengan saya, tanpa menyebar ulang foto jadwal setiap kali ada perubahan.",
  },
  {
    school: "SD Pelita",
    role: "Guru kelas",
    count: "5",
    unit: "menit masa berlaku QR sesi",
    detail: "Hanya terbuka saat jam pelajaran aktif",
    need: "Saya ingin mencatat kehadiran dengan memindai kartu siswa, tanpa menghapus catatan sakit dan izin.",
  },
  {
    school: "SMPN Dahlia",
    role: "Operator",
    count: "2",
    unit: "format arsip kelas",
    detail: "XLSX dan JSON, tetap dapat diunduh pada masa tenggang",
    need: "Saya ingin nilai, presensi, dan jurnal tetap di sekolah saat penugasan guru berganti.",
  },
  {
    school: "SMA Cahaya",
    role: "Kepala Sekolah",
    count: "1",
    unit: "salinan tetap untuk setiap pengajuan",
    detail: "Catatan supervisi melekat pada versi yang dibaca",
    need: "Saya ingin meninjau modul ajar yang benar-benar diajukan guru, bukan berkas yang masih berubah.",
  },
  {
    school: "MI Anggrek",
    role: "Guru",
    count: "0",
    unit: "kelas pribadi yang terbuka untuk sekolah",
    detail: "Sekolah hanya membaca dokumen yang diajukan",
    need: "Saya ingin catatan di kelas pribadi tetap milik saya, walau saya bergabung dengan sekolah.",
  },
  {
    school: "SMK Cendekia",
    role: "Kepala Sekolah",
    count: "5",
    unit: "siswa, batas terkecil angka gabungan",
    detail: "Kelompok yang lebih kecil disembunyikan",
    need: "Saya ingin laporan semester yang angkanya berhenti berubah setelah dikunci.",
  },
];

export const topics = ["Umum", "Administrasi", "Privasi & Data", "Harga"] as const;

export const questions: { topic: (typeof topics)[number]; ask: string; answer: string }[] = [
  {
    topic: "Umum",
    ask: "Apa itu ImajiLearn Sekolah?",
    answer:
      "Ruang kerja untuk kepala sekolah, operator, dan guru. Jadwal, kelas resmi, presensi, supervisi, dan laporan berada dalam satu aplikasi, dengan menu yang mengikuti peran masing-masing.",
  },
  {
    topic: "Umum",
    ask: "Apakah terhubung dengan aplikasi Guru dan Ruang Kelas?",
    answer:
      "Ya. Guru tetap bekerja di aplikasi Guru dengan akun yang sama. Jadwal dan kelas resmi yang ditugaskan muncul di sana, dan guru memilih sendiri perangkat ajar yang diajukan ke sekolah.",
  },
  {
    topic: "Umum",
    ask: "Bagaimana cara mendaftarkan sekolah?",
    answer:
      "Buat akun, verifikasi email, lalu isi profil sekolah. NPSN boleh menyusul. Pendaftar menjadi admin dan mengundang guru serta operator lewat email setelah paket aktif.",
  },
  {
    topic: "Administrasi",
    ask: "Apakah ImajiLearn menggantikan Dapodik dan ARKAS?",
    answer: "Tidak. Pelaporan resmi tetap melalui Dapodik dan ARKAS. ImajiLearn tidak mengirim data ke kedua aplikasi itu.",
  },
  {
    topic: "Administrasi",
    ask: "Bagaimana presensi dicatat?",
    answer:
      "Guru memindai kartu siswa dengan kamera atau pemindai USB, atau menampilkan QR sesi selama jam pelajaran. Keduanya mengisi catatan yang sama, dan tidak menimpa sakit, izin, atau alpa yang sudah dicatat.",
  },
  {
    topic: "Administrasi",
    ask: "Apa yang terjadi saat guru kelas berganti?",
    answer: "Guru lama kehilangan akses begitu penugasan berubah. Daftar siswa, nilai, presensi, dan jurnalnya tetap di arsip sekolah.",
  },
  {
    topic: "Privasi & Data",
    ask: "Apakah sekolah dapat melihat nilai setiap siswa di pemantauan?",
    answer: "Tidak. Pemantauan hanya menampilkan angka gabungan. Kelas dengan data kurang dari 5 siswa disembunyikan agar kondisi seorang siswa tidak dapat ditebak.",
  },
  {
    topic: "Privasi & Data",
    ask: "Siapa yang dapat membaca catatan supervisi?",
    answer: "Catatan berstatus draf hanya terlihat oleh admin. Guru yang bersangkutan dapat membacanya setelah catatan dibagikan.",
  },
  {
    topic: "Privasi & Data",
    ask: "Apakah semua materi guru terlihat oleh sekolah?",
    answer: "Tidak. Isi materi, LKPD, dan naskah hanya terlihat setelah guru mengajukannya. Refleksi mengajar juga tetap privat, kecuali guru memilih membagikannya.",
  },
  {
    topic: "Privasi & Data",
    ask: "Apa yang terjadi pada data setelah paket berakhir?",
    answer: "Admin masih dapat mengunduh arsip kelas selama tujuh hari. Data tidak dihapus otomatis.",
  },
  { topic: "Harga", ask: "Berapa biaya ImajiLearn Sekolah?", answer: "Paket berlaku untuk satu sekolah. Tarifnya belum diumumkan." },
  {
    topic: "Harga",
    ask: "Apakah guru perlu membayar lagi?",
    answer: "Tidak, selama guru menjadi anggota aktif di sekolah yang paketnya aktif. Guru tanpa sekolah memakai Paket Guru.",
  },
];
