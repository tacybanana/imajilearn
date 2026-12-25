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

## Pelajaran

- Bandingkan tampilan memakai app lama yang berjalan dengan data sintetis. Membaca CSS lama saja melewatkan urutan penimpaan.
- Data operasional terbaru produk lama hanya ada sebagai perubahan lokal, bukan di remote. Jangan menganggap skema produksi sama dengan source lokal.
- Huma melewati struct tertanam yang namanya tidak diekspor, sehingga cookie di dalamnya selalu kosong.
- Dialog native baru lepas dari halaman setelah animasi tutup selesai. Uji browser harus menunggu elemen `dialog` hilang, bukan atribut `open`.
- Uji lama mencatat 855 lulus, 1 gagal karena harapan menu usang, dan 14 dilewati karena tanpa PostgreSQL.

## Handoff

### Kelas pribadi (T-06, 26 Desember 2026)

- Kelas pribadi selesai di branch `feat/personal-classes`. Ruang Kelas dan portal siswa pindah ke T-06b.
- Komponen yang dipakai lintas layar ada di `apps/guru/app/classwork/`. Gayanya di `classwork.css`, berasal dari nilai produk lama dan dibatasi oleh pembungkus `.classwork` dan `.schedule`.
- T-07 mengembalikan tautan yang sengaja ditinggalkan: materi pada kartu jadwal dan beranda, "Terakhir dibuka", tombol soal remedial, tautan naskah pada kolom nilai, dan materi pada lembar sesi. T-06b mengembalikan tab Ruang Kelas.
- Teks layar kelas memakai awalan `class.` dan teks cetak memakai `print.` di `apps/guru/locales`.

### Akun

T-01 sampai T-06 menunggu review. Branch bertumpuk mengikuti urutan WBS. Uji browser memakai `tests/browser/stack.mjs`, yang menyalakan API, database baru, dan app hasil build. Lanjutkan ke T-06b. Landing Sekolah menyebut fitur T-05 dan T-08, jadi rilis bersama keduanya.
