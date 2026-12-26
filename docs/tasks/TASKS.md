# Tracker

Status: Planned, In progress, In review (PR terbuka), Blocked, Done (sudah masuk `dev`).

| ID | Pekerjaan | Status | PR | Bukti |
|---|---|---|---|---|
| T-01 | Bootstrap | In review | [PR 1](https://github.com/tacybanana/imajilearn/pull/1) | Uji Go 4 paket lulus, lint, typecheck, kontrak |
| T-01b | Workflow CI GitHub Actions | Blocked | - | Branch lokal `chore/ci-workflow`; token GitHub belum punya scope `workflow` |
| T-02 | Landing utama | In review | [PR 2](https://github.com/tacybanana/imajilearn/pull/2) | 4 uji browser, 2 uji konfigurasi, [tangkapan layar](../evidence/T-02/laptop.png) |
| T-03 | Akun | In review | [PR 3](https://github.com/tacybanana/imajilearn/pull/3) | 14 uji integrasi, 3 uji browser, [tangkapan layar](../evidence/T-03/landing.png) |
| T-04 | Langganan, sekolah, undangan | In review | [PR 4](https://github.com/tacybanana/imajilearn/pull/4) | 10 uji integrasi baru, 3 uji browser, [tangkapan layar](../evidence/T-04/landing.png) |
| T-04b | Samakan tampilan dengan produk lama (REQ-UI-01) | In review | [PR 5](https://github.com/tacybanana/imajilearn/pull/5) | Perbandingan [Guru](../evidence/T-04b/akun.png) dan [Sekolah](../evidence/T-04b/sekolah.png), 10 uji browser |
| T-04c | Landing Sekolah dengan tampilan lama | In review | [PR 6](https://github.com/tacybanana/imajilearn/pull/6) | [Tangkapan layar](../evidence/T-04c/gelap.png), 6 uji browser |
| T-05 | Kelas resmi, jadwal, presensi, ekspor | In review | [PR 7](https://github.com/tacybanana/imajilearn/pull/7) | [Tangkapan layar](../evidence/T-05/siswa.png), uji Go, 8 uji browser |
| T-06 | Kelas pribadi | In review | [PR 8](https://github.com/tacybanana/imajilearn/pull/8) | [Tangkapan layar](../evidence/T-06/nilai.png), [perbandingan](../evidence/T-06/perbandingan.png), uji Go, 29 uji unit, 17 uji browser |
| T-07a | Studio: materi, bacaan bergambar, mesin AI | In review | [PR 9](https://github.com/tacybanana/imajilearn/pull/9) | [Tangkapan layar](../evidence/T-07a/bacaan.png), [perbandingan](../evidence/T-07a/perbandingan.png), uji Go, 32 uji unit, 23 uji browser |
| T-07b | Studio: slide dan lagu | In review | [PR 10](https://github.com/tacybanana/imajilearn/pull/10) | [Slide](../evidence/T-07b/slide.png), [lagu](../evidence/T-07b/lagu.png), uji Go, 33 uji unit, 17 uji browser |
| T-07f | Studio: visual interaktif dan demo | In review | [PR 11](https://github.com/tacybanana/imajilearn/pull/11) | [Visual](../evidence/T-07f/visual.png), [perbandingan](../evidence/T-07f/perbandingan.png), uji Go, 36 uji unit, 13 uji browser |
| T-07e | Soal dan ujian | In review | [PR 12](https://github.com/tacybanana/imajilearn/pull/12) | [Naskah](../evidence/T-07e/naskah.png), [perbandingan](../evidence/T-07e/perbandingan.png), uji Go, 38 uji unit, 14 uji browser |
| T-07d | LKPD | In review | [PR 13](https://github.com/tacybanana/imajilearn/pull/13) | [Teka-teki silang](../evidence/T-07d/silang.png), [perbandingan](../evidence/T-07d/perbandingan.png), uji Go, 41 uji unit, 20 uji browser |
| T-07g | Naskah dan materi pada kelas | In review | [PR 14](https://github.com/tacybanana/imajilearn/pull/14) | [Perbandingan](../evidence/T-07g/perbandingan.png), uji Go, 41 uji unit, 9 uji browser |
| T-07c | Modul Ajar | In review | [PR 15](https://github.com/tacybanana/imajilearn/pull/15) | [Halaman cetak](../evidence/T-07c/cetak.png), [perbandingan](../evidence/T-07c/perbandingan.png), uji Go, 43 uji unit, 11 uji browser |
| T-06b | Ruang Kelas dan portal siswa | In review | [PR 16](https://github.com/tacybanana/imajilearn/pull/16) | [Perbandingan](../evidence/T-06b/perbandingan.png), [portal siswa](../evidence/T-06b/siswa.png), uji Go, 47 uji unit, 42 uji browser |
| T-08 | Supervisi, laporan, pustaka | In review | [PR 17](https://github.com/tacybanana/imajilearn/pull/17) | [Supervisi](../evidence/T-08/supervisi.png), [laporan](../evidence/T-08/laporan.png), uji Go, 47 uji unit, 56 uji browser |
| T-09 | Operasional platform | In review | [PR 18](https://github.com/tacybanana/imajilearn/pull/18) | [Operasional](../evidence/T-09/operasional.png), [log audit](../evidence/T-09/log.png), uji Go, 47 uji unit, 15 uji browser |
| T-10 | PWA, uji akhir, rencana migrasi | In review | [PR 19](https://github.com/tacybanana/imajilearn/pull/19) | [Beranda dan jadwal](../evidence/T-10/beranda-jadwal.png), [materi dan kelas](../evidence/T-10/materi-kelas.png), [rencana migrasi](../plans/02-migrasi-data.md), uji Go, 47 uji unit, 66 uji browser |
| T-11 | Perbaikan audit keamanan | In review | [PR 20](https://github.com/tacybanana/imajilearn/pull/20) | [Verifikasi](../evidence/T-11/verifikasi.png), [Google](../evidence/T-11/google.png), uji Go, 47 uji unit, 67 uji browser |
| T-12 | Tindak lanjut audit: sesi, batas, dan data di browser | In review | [PR 21](https://github.com/tacybanana/imajilearn/pull/21) | Uji Go, 48 uji unit, 67 uji browser |
| T-13 | Kata sandi untuk mengangkat admin dan sisa temuan audit | In review | [PR 22](https://github.com/tacybanana/imajilearn/pull/22) | [Dialog](../evidence/T-13/admin.png), uji Go, 48 uji unit, uji browser |
| T-14 | Verifikasi NPSN | In review | [PR 23](https://github.com/tacybanana/imajilearn/pull/23) | [Kirim bukti](../evidence/T-14/kirim.png), [periksa](../evidence/T-14/periksa.png), uji Go, 48 uji unit, 69 uji browser |
| T-15 | Kunci jawaban setelah pengumpulan ditutup | In review | [PR 24](https://github.com/tacybanana/imajilearn/pull/24) | Uji Go dan uji browser Ruang Kelas |

## Butuh keputusan pemilik produk

| ID | Pertanyaan | Dampak bila belum diputuskan |
|---|---|---|
| D-01 | Harga paket, gateway pembayaran, format invoice | Pembayaran tetap simulasi |
| D-03 | Angka bawaan kuota AI harian | Memakai nilai awal yang ditandai sementara |
| D-04 | Retensi data setelah langganan berakhir | Tidak ada penghapusan otomatis |
| D-05 | Penjadwal pengingat di produksi dan domain pengirim | Perintah pengingat dijalankan manual |
| D-07 | Izin memakai tiga halaman bahan ajar fotosintesis pada demo dan landing | Halaman tetap tampil seperti produk lama. Asal dan lisensinya belum tercatat |
| D-08 | Sumber angka belanja AI yang terverifikasi, misalnya tagihan Kie.ai | Hanya kredit yang dilaporkan dan perkiraan rupiah yang tampil |
| D-06 | Backlog di bagian akhir spec produk | Tidak dikerjakan |
