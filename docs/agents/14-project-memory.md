# Memory proyek

## Keputusan

| ID | Keputusan | Alasan |
|---|---|---|
| ADR-01 | Kontrak OpenAPI dihasilkan dari tipe Go memakai Huma di atas `net/http` | Satu definisi untuk validasi, dokumentasi, dan klien. Kontrak yang ditulis terpisah mudah berbeda dari kode |
| ADR-02 | Query memakai `pgx` langsung, tanpa sqlc | Banyak query kecil; pemetaan struct pgx sudah cukup dan tidak menambah langkah generate |
| ADR-03 | Runner migrasi kecil dari SQL tersemat | Hanya butuh maju, checksum, dan advisory lock |
| ADR-04 | CSRF memakai `http.CrossOriginProtection` | Tersedia di pustaka standar dan tidak butuh token di klien |
| ADR-05 | PWA tetap app terpisah pada `/app/` | Identitas dan scope aplikasi terpasang tidak boleh berubah |
| ADR-06 | TypeScript 5.9 dan ESLint 9 | `openapi-typescript` membutuhkan TypeScript 5.x. Plugin bawaan `eslint-config-next` belum menerima ESLint 10, walau ESLint 9 sudah tidak didukung. Naikkan keduanya saat plugin siap |
| ADR-07 | Pendaftaran menunggu di `registrations`, bukan sebagai akun tanpa verifikasi | Mencegah pihak lain memasang kata sandi pada email orang sebelum pemiliknya mendaftar |
| ADR-08 | Verifikasi di browser lain tidak langsung masuk | Tautan bisa berasal dari pendaftaran orang lain, sehingga kata sandi tetap harus dibuktikan |
| ADR-09 | Penyegaran `last_seen_at` paling sering tiap lima menit | Mengurangi penulisan tanpa mengubah batas diam 24 jam secara berarti |
| ADR-10 | Undangan hanya lewat email atau tautan yang terikat email; kode massal dihapus | Persetujuan data dan peran harus sampai ke orang yang tepat |
| ADR-11 | Paket yang berakhir menutup dasbor sekolah, tetapi admin tetap dapat membuka profil dan langganan | Admin perlu jalan untuk memperpanjang |
| ADR-12 | Tampilan mengikuti produk lama; hanya kode dan logic yang ditulis ulang | Keputusan pemilik produk. Menggantikan desain baru di PR 2, 3, dan 4 |
| ADR-13 | `packages/ui/src/base.css` memuat gaya Sekolah lama sebagai dasar, lalu `guru.css` menimpa dengan nilai Guru | Satu komponen melayani dua tampilan tanpa cabang di TSX |
| ADR-14 | Gulir halus landing memakai Lenis dan berhenti saat `prefers-reduced-motion` aktif | Permintaan pemilik produk. Source lama tidak memuat Lenis |
| ADR-15 | Adegan 3D landing Sekolah memakai WebGL2 langsung dengan titik dari `gl_VertexID` | Tiga adegan cukup dengan satu berkas; pustaka 3D menambah ratusan KB untuk landing |
| ADR-16 | Guru membuka Kelas Resmi di app Guru, bukan di app Sekolah | App Sekolah hanya melayani staf. Alamat `/kelas-resmi`, `/kalender`, dan `/presensi-kelas` tetap dipakai |
| ADR-17 | Paket Guru yang berakhir hanya menutup perubahan. Membaca, mencetak, dan mengunduh kelas pribadi tetap terbuka | Data kelas milik guru, sehingga guru harus bisa mengambilnya |
| ADR-18 | Nilai yang belum disimpan dihitung server lewat endpoint preview | Satu rumus untuk layar, Excel, dan cetakan. Pecahan eksak tidak perlu ditulis dua kali |
| ADR-19 | Media Studio dibuat worker di server. Baris media sekaligus baris antrean | Produk lama membuat media lewat permintaan browser yang berulang, sehingga berhenti saat halaman ditutup |
| ADR-32 | Kunci jawaban "setelah pengumpulan ditutup" menunggu tenggat, atau guru menutup tugas bila kiriman terlambat diterima | Keputusan pemilik produk. Siswa yang sudah selesai tidak bisa membagikan kunci kepada yang belum |
| ADR-31 | Super Admin hanya satu akun, yaitu pemilik platform | Keputusan pemilik produk. `PLATFORM_ADMIN_IDS` dengan lebih dari satu ID menghentikan server saat menyala |
| ADR-30 | NPSN diperiksa manusia lewat berkas bukti, dan hanya NPSN terverifikasi yang unik | Keputusan pemilik produk. Mengetik nomor tidak membuktikan apa pun, dan tidak ada layanan resmi yang dapat dipakai untuk memeriksanya otomatis |
| ADR-29 | Item pustaka sekolah tetap terbit setelah pembuatnya keluar | Keputusan pemilik produk. Guru lain tetap dapat memakainya, dan admin dapat mencabutnya kapan saja |
| ADR-28 | Tautan email saja tidak mengaktifkan akun, dan sesi saja tidak menambah cara masuk | Siapa pun bisa mengetik email orang lain, dan sesi terbuka bisa dipakai orang lain. Kata sandi membuktikan orangnya sama |
| ADR-27 | PWA mengimpor komponen dari `apps/guru` dengan alias, bukan paket bersama | Hanya dua app yang memakainya dan produk lama juga begitu. Memindahkan ratusan berkas ke `packages/` tidak memberi manfaat sekarang |
| ADR-26 | Pengingat langganan adalah perintah sekali jalan, bukan tugas di dalam server | Beberapa proses API tidak saling berebut, dan email sungguhan baru keluar setelah pemilik produk memasang penjadwal |
| ADR-25 | Pengajuan dan pustaka memakai satu tabel salinan beku. Kesiapan guru hanya menghitung yang diajukan | Sekolah hanya boleh membaca yang sengaja dibagikan guru, termasuk jumlahnya. Produk lama menghitung semua perangkat pribadi |
| ADR-24 | Nomor percobaan siswa menggantikan kunci idempotensi, dan mengakhiri sesi berarti menghapus barisnya | Tidak perlu tabel kunci, nomor epoch, atau versi PIN. Unik per siswa dan tugas sudah dijamin database |
| ADR-23 | Kisi teka-teki silang hanya dihitung di Go | Produk lama menghitungnya di browser dan server dengan kode yang sama. Dua bahasa berarti dua salinan yang bisa berbeda |
| ADR-22 | Ujian, LKPD, dan Modul Ajar memakai satu mesin dokumen generik | Pustaka, versi, salinan, antrean, dan batasnya sama. Ujian dikerjakan lebih dulu karena Modul Ajar melampirkan keduanya |
| ADR-21 | Satu adegan 3D dengan dua perender: WebGL, atau SVG bila WebGL tidak ada | Produk lama memelihara gambar cadangan terpisah untuk setiap model |
| ADR-20 | Studio dikerjakan sebelum Ruang Kelas dan dipecah menjadi T-07a sampai T-07e | Tugas Ruang Kelas mengambil isi dari bacaan, LKPD, dan ujian |

## Pelajaran

- Bandingkan tampilan memakai app lama yang berjalan dengan data sintetis. Membaca CSS lama saja melewatkan urutan penimpaan.
- Data operasional terbaru produk lama hanya ada sebagai perubahan lokal, bukan di remote. Jangan menganggap skema produksi sama dengan source lokal.
- Huma melewati struct tertanam yang namanya tidak diekspor, sehingga cookie di dalamnya selalu kosong.
- Dialog native baru lepas dari halaman setelah animasi tutup selesai. Uji browser harus menunggu elemen `dialog` hilang, bukan atribut `open`.
- Huma keliru menamai skema bila satu struct masukan dengan `Body` anonim dipakai dua operasi. Validasinya lalu memakai skema operasi lain. Beri nama tipe `Body` yang dipakai bersama.
- Uji lama mencatat 855 lulus, 1 gagal karena harapan menu usang, dan 14 dilewati karena tanpa PostgreSQL.

- Di mesin dengan RAM terbatas, jalankan `go test -p 2 ./...`. Paralelisme penuh pernah membuat koneksi ke database uji kehabisan waktu.
- PDFium butuh sekitar lima detik untuk dikompilasi. Server memanaskannya saat mulai supaya unggahan pertama tidak menunggu.

## Handoff

### Perbaikan audit keamanan (T-11 sampai T-13, 26 Desember 2026)

- Memperbaiki temuan audit kode. Laporan lengkap tidak disimpan di repo karena repo publik.
- Berkas PDF tidak dipercaya: bookmark bisa berputar, satu gambar bisa ditempel ribuan kali, dan satu halaman bisa digambar tanpa selesai. Contohnya ada di `internal/pdf/hostile_test.go`.
- Batas yang hanya menghitung kegagalan memakai `httpx.Limit` sebelum pemeriksaan dan `httpx.GiveBack` setelah berhasil. Satu sekolah sering berbagi satu alamat, jadi batas per alamat bisa mengunci teman sekelas.
- `accounts.ProvePassword` meminta kata sandi lagi sebelum tindakan yang memberi akses tetap. Sesi baru dari kata sandi dibuka lewat `proof.hold`, supaya tidak lolos dari reset yang sedang berjalan.
- Data pribadi yang disimpan di browser wajib memakai awalan `imajilearn-` dan memuat ID akun. Kunci itu dihapus saat keluar dan saat akun lain masuk.
- Setelah `signOut`, buka halaman berikutnya dengan muat penuh, bukan router, supaya memori ikut bersih.

### PWA dan rencana migrasi (T-10, 26 Desember 2026)

- Layar PWA ada di `apps/pwa/app/(aplikasi)`. Perubahan komponen Guru ikut tampil di sini, jadi jalankan juga `tests/browser/pwa.test.mjs`.
- Teks khusus PWA memakai awalan `pwa.` di `apps/pwa/locales`. Teks lain diambil dari kamus Guru.
- Ganti nama cache di `public/sw.js` bila `offline.html` berubah.
- Isi `GURU_ORIGIN` saat build PWA, karena pengalihan ditentukan saat build.
- Migrasi data baru berupa rencana di `docs/plans/02-migrasi-data.md`. Skema produksi belum diperiksa.

### Operasional platform (T-09, 26 Desember 2026)

- Server ada di `apps/api/internal/ops`, pengingat di `internal/billing/notices.go`, dan layarnya di `apps/school/app/(platform)`.
- Isi `PLATFORM_ADMIN_IDS` dengan ID akun, bukan email. ID akun terlihat pada jawaban `GET /api/v1/me`.
- Uji Go memakai `app.Admit(client)` untuk menjadikan sebuah akun Super Admin.
- Endpoint saldo Kie.ai belum pernah dipanggil dengan kunci sungguhan.

### Supervisi, laporan, dan pustaka (T-08, 26 Desember 2026)

- Server ada di `apps/api/internal/review`. Pembekuan dan penyalinan isi ada di `internal/studio/copies.go`; jenis dokumen baru harus ditambahkan di sana supaya bisa diajukan.
- Layar bersama ada di `packages/ui/src/review` dan dipakai app Sekolah serta app Guru. Guru membukanya dari menu akun: `/supervisi` dan `/pustaka`.
- Tombol `SubmitToSchool` hanya muncul bila akun tergabung di sekolah dengan paket aktif.
- `PrintActions` menambah tombol cetak serta dialog kop pada halaman Sekolah. Bungkus judul cetak dengan `Letterhead`.

### Ruang Kelas dan portal siswa (T-06b, 26 Desember 2026)

- Server ada di `apps/api/internal/portal`. Layar guru di `apps/guru/app/(ruang)/ruang-kelas/`, layar siswa di `apps/guru/app/ruang/` tanpa akun dewasa.
- Isi baru yang boleh dilihat siswa harus ditambahkan ke `StudentQuestion`, `StudentWorksheet`, atau `StudentMedia`. Jangan mengirim tipe Studio langsung.
- `ShareLink` di `apps/guru/app/classwork/share-link.tsx` membuka form bagikan dengan isi yang sudah terpilih.
- Produksi menolak mulai tanpa `STUDENT_PIN_SECRET`. Menggantinya membatalkan semua PIN.
- Teks layar guru memakai awalan `portal.`, teks siswa memakai `room.`.

### Studio: materi dan bacaan (T-07a, 26 Desember 2026)

- Mesin AI ada di `apps/api/internal/ai`, pembaca PDF di `internal/pdf`, dan antrean di `internal/studio/worker.go`. Jenis media baru cukup menambah generator, fixture, lalu satu entri di `apps/guru/app/studio/kinds.ts`.
- Tab dan kartu Studio hanya menampilkan jenis yang sudah punya halaman. Tambahkan bersama fiturnya.
- Model baru butuh aturan di `internal/studio/visual.go`, adegan di `apps/guru/app/studio/visual/`, dan satu baris di `scenes.ts`.
- Jenis dokumen baru cukup menambah satu `docKind` di `internal/studio` dan mendaftarkannya di `studio.go`. Di layar, `useDocument` sudah menangani simpan otomatis, bentrok versi, dan kemajuan.
- Pustaka, pemilih sumber, serta aksi salin dan hapus dokumen ada di `apps/guru/app/studio/documents/` dan dipakai LKPD serta Modul Ajar.
- `useDocument(..., { manual: true })` dipakai layar yang punya tombol Simpan, seperti LKPD dan Modul Ajar.
- Media yang pernah selesai dikenali dari `generated_at`, bukan `status`. Status kembali `queued` selama satu gambarnya dibuat ulang.
- Penyedia AI sungguhan belum pernah dipanggil. Uji memakai server tiruan dan `AI=fixture`.

### Kelas pribadi (T-06, 26 Desember 2026)

- Kelas pribadi selesai di branch `feat/personal-classes`. Ruang Kelas dan portal siswa pindah ke T-06b.
- Komponen yang dipakai lintas layar ada di `apps/guru/app/classwork/`. Gayanya di `classwork.css`, berasal dari nilai produk lama dan dibatasi oleh pembungkus `.classwork` dan `.schedule`.
- Teks layar kelas memakai awalan `class.` dan teks cetak memakai `print.` di `apps/guru/locales`.

### Akun

T-01 sampai T-15 menunggu review. Branch bertumpuk mengikuti urutan WBS. Uji browser memakai `tests/browser/stack.mjs`, yang menyalakan API, database baru, dan app hasil build. Pekerjaan berikutnya menunggu keputusan di tracker. Landing Sekolah menyebut fitur T-05 dan T-08, jadi rilis bersama keduanya.
