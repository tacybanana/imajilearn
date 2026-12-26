# Spec produk

Status: diterima sebagai arah kerja rewrite. Perubahan kebijakan bisnis tetap keputusan pemilik produk.

## Tujuan

Guru menyiapkan perangkat ajar dan menjalankan kelas dengan lebih sedikit pekerjaan ulang. Sekolah mengelola staf, kelas resmi, jadwal, presensi, supervisi, dan laporan tanpa mengambil kepemilikan atas kelas pribadi guru.

## Aktor

| Aktor | Tujuan | Batas |
|---|---|---|
| Pengunjung | Memilih produk dan mendaftar | Tidak melihat data akun |
| Guru mandiri | Memakai Studio dan kelas pribadi | Hanya data miliknya |
| Admin sekolah | Membeli paket, mengatur staf dan data resmi | Hanya sekolahnya; tidak membaca kelas pribadi |
| Operator sekolah | Menjalankan administrasi | Tidak mengubah langganan atau peran admin |
| Guru sekolah | Mengajar kelas yang ditugaskan | Hanya penugasan aktif |
| Siswa | Mengerjakan tugas dan presensi | Sesi terpisah; hanya data dirinya |
| Super Admin | Mengatur batas dan memantau operasional | Tidak melihat isi kelas, identitas siswa, atau dokumen guru |

## Kebutuhan dan acceptance

### Landing

- **REQ-SITE-01** Landing utama hanya memuat perkenalan singkat, mockup, serta CTA Guru dan Sekolah. Keduanya tautan biasa ke tab baru dari konfigurasi build. Diterima bila kedua tautan benar di desktop dan mobile, tanpa login atau panggilan API.
- **REQ-UI-01** Tampilan semua app sama dengan produk lama. Diterima bila perbandingan tangkapan layar per halaman hanya berbeda pada bagian yang dicatat di PR.
- **REQ-SITE-02** Landing Guru dan Sekolah menjelaskan produknya sendiri dan menyediakan Daftar serta Masuk.

### Akun

- **REQ-ACC-01** Satu identitas dewasa untuk Guru, Sekolah, dan PWA. Login lewat email dan kata sandi atau Google.
- **REQ-ACC-02** Pendaftaran manual aktif setelah email diverifikasi. Tautan berlaku satu jam, sekali pakai, dapat dikirim ulang, dan tidak menghapus tujuan undangan. Bila tautan dibuka di browser lain, kata sandi yang dibuat saat mendaftar juga diminta.
- **REQ-ACC-03** Google menyimpan `sub` sebagai kunci. Email yang sudah punya akun kata sandi masuk ke alur penautan yang meminta bukti kepemilikan. Menghubungkan Google dari pengaturan akun meminta kata sandi saat ini.
- **REQ-ACC-04** Setelah login atau verifikasi, pengguna kembali ke tujuan awal yang diizinkan.
- **REQ-ACC-05** Sesi siswa memakai cookie, tabel, dan guard sendiri. Sesi dewasa tidak membuka portal siswa, begitu pula sebaliknya.
- **REQ-ACC-06** Pemulihan kata sandi memakai tautan sekali pakai dan mengakhiri semua sesi lama. Akun Google yang terhubung ikut dilepas, kecuali akun itu belum punya kata sandi.

### Langganan dan keanggotaan

- **REQ-SUB-01** Paket Guru mandiri melekat pada akun; paket Sekolah melekat pada sekolah dan mencakup hak Guru bagi staf aktif.
- **REQ-SUB-02** Paket aktif hanya setelah pembayaran terverifikasi. Mode simulasi ditandai dan tidak dihitung sebagai pendapatan.
- **REQ-SUB-03** H-7 pengingat; hari H email perpanjangan dan AI berhenti; admin punya tujuh hari untuk mengunduh arsip; H+7 akses ditutup dan email terakhir dikirim. Tidak ada penghapusan otomatis. Pengingat tidak dikirim dua kali atau setelah perpanjangan.
- **REQ-SUB-04** Hak paket diperiksa Go pada API, URL langsung, file, dan ekspor.
- **REQ-SCH-01** Admin sekolah membuktikan NPSN dengan mengirim berkas yang diperiksa Super Admin. NPSN terverifikasi hanya milik satu sekolah dan tampil di kop serta laporan. NPSN yang belum terverifikasi tidak menghalangi sekolah lain. Super Admin dapat mencabut verifikasi saat ada sengketa.
- **REQ-SCH-02** Undangan terikat email, sekolah, dan peran; berlaku tujuh hari, sekali klaim, dapat dicabut atau dikirim ulang. Undangan terbuka ikut dicabut saat pengirimnya keluar atau perannya tidak lagi boleh memberi undangan itu. Semua admin menerima email saat ada admin baru. Mengundang atau mengangkat admin meminta kata sandi. Penerima melihat nama sekolah, peran, dan kebijakan data sebelum menyetujui.
- **REQ-SCH-03** Klaim memeriksa email, status sekolah, undangan, dan kursi dalam satu transaksi. Dua klaim bersamaan menghasilkan satu keanggotaan.
- **REQ-SCH-04** Default 20 kursi staf, termasuk admin pertama, operator, guru, dan undangan aktif. Menurunkan batas tidak mengeluarkan anggota.
- **REQ-SCH-05** Admin terakhir tidak dapat keluar atau diturunkan.

### Data sekolah

- **REQ-CLS-01** Kelas Resmi menyimpan roster, nilai, presensi, dan jurnal milik sekolah. Akses guru mengikuti penugasan aktif; pencabutan tidak menghapus arsip.
- **REQ-CLS-02** Kelas pribadi tetap terpisah. Sekolah hanya membaca salinan yang diajukan guru.
- **REQ-TTB-01** Jadwal per semester memeriksa benturan guru, kelas, dan ruang, serta mendukung WIB, WITA, WIT, hari libur, draf, dan terbit.
- **REQ-TTB-02** Jadwal resmi muncul otomatis pada akun guru yang sudah mengklaim undangan.
- **REQ-ATT-01** Pemindaian kartu dan QR sesi hanya berlaku pada sesi resmi aktif. QR sesi hidup paling lama lima menit, berakhir bersama sesi, dan gugur saat jadwal diterbitkan ulang atau hak dicabut.
- **REQ-ATT-02** Kedua cara menulis Hadir ke catatan yang sama. Pemindaian ulang tidak menggandakan dan tidak menimpa Sakit, Izin, atau Alpa.
- **REQ-ATT-03** Guru berhak dapat mengisi manual di luar jam. Guru yang hanya punya jadwal tidak dapat membuka nilai atau jurnal.
- **REQ-EXP-01** Admin mengunduh arsip XLSX dan JSON, termasuk dalam masa unduh. Arsip tidak memuat kode kartu atau kredensial.
- **REQ-SPV-01** Guru mengajukan salinan ujian, LKPD, atau media ke sekolah dan dapat menariknya. Catatan supervisi dapat menunjuk salinan yang diajukan. Draf catatan hanya terlihat penulisnya, dan isinya terkunci setelah dibagikan ke guru.
- **REQ-RPT-01** Laporan dapat dikunci. Setelah dikunci isinya tetap. Agregat menyembunyikan kelompok kurang dari lima siswa.
- **REQ-RPT-02** Anggota sekolah berbagi perangkat lewat pustaka. Yang disalin menjadi milik penyalin, dan pencabutan tidak menghapus salinan itu. Item tetap terbit setelah pembuatnya keluar, dan admin dapat mencabutnya.

### Kelas pribadi, portal siswa, dan Studio

- **REQ-CLR-01** Guru mengelola roster, nilai, presensi manual, jurnal, dan jadwal pribadi.
- **REQ-CLR-02** Siswa masuk dengan kode ruang, nama, dan PIN. Lima salah menunda 15 menit; sepuluh salah mengunci sampai guru membuka kunci atau mengganti PIN. PIN salah juga dibatasi 60 per koneksi dan 300 per kelas dalam 15 menit.
- **REQ-CLR-03** Guru membagikan bacaan, LKPD, atau ujian. Jawaban objektif dinilai otomatis, uraian menunggu guru, dan nilai masuk buku nilai setelah disetujui. Kunci jawaban yang dijanjikan setelah pengumpulan ditutup baru tampil saat tidak ada lagi kiriman yang diterima. Tugas yang kuncinya sudah tampil tidak dapat dibuka lagi.
- **REQ-STD-01** Modul Ajar memuat capaian, tujuan, kegiatan, dan asesmen. Media Ajar terdiri atas bacaan berilustrasi, slide, lagu, dan visual interaktif.
- **REQ-STD-02** LKPD dan ujian dibuat, diedit, dicetak, dan dapat dibagikan ke ruang kelas.

### Operasional dan AI

- **REQ-OPS-01** Super Admin mengatur batas staf dan AI tanpa mengubah kode. Nol menutup akses; kosong memakai bawaan.
- **REQ-OPS-02** Kuota AI direservasi secara atomik per sekolah, staf, atau Guru mandiri dan berganti pada tengah malam WIB.
- **REQ-OPS-03** Pendapatan hanya dari pembayaran nyata terverifikasi. Saldo, kredit terpakai, token, estimasi rupiah, dan belanja terverifikasi ditampilkan terpisah.
- **REQ-OPS-04** Tindakan Super Admin masuk log audit.
- **REQ-PWA-01** Aplikasi terpasang mempertahankan origin, scope `/app/`, dan identitas manifest lama.

## Di luar batch ini

Buku Induk ke Rapor, jadwal resmi ke nilai resmi, pengajuan Modul Ajar ke supervisi, portal orang tua terhubung, guru pengganti, jadwal resmi di PWA, pemulihan arsip, pembayaran nyata, dan pengiriman Resend terjadwal menunggu keputusan.
