# Inventaris produk lama

Dibaca dari source lama tanpa mengubahnya. **Nyata** berarti ada penyimpanan server. **Contoh** berarti fixture atau penyimpanan browser saja.

## Fitur

| Fitur | Aktor | Status lama | Keputusan | Alasan | Task |
|---|---|---|---|---|---|
| Landing Guru | Pengunjung | Nyata | Bangun ulang | Pisah dari landing utama | T-03 |
| Landing Sekolah | Pengunjung | Nyata, belum dirilis | Tulis ulang, tampilan sama | Testimoni karangan dan klaim modul backlog tidak dibawa. Lisensi templat asalnya belum jelas | T-04c |
| Email, kata sandi, Google, sesi | Dewasa | Nyata | Bangun ulang | Identitas bersama semua app | T-03 |
| Pemulihan kata sandi | Dewasa | Tidak ada | Tambah | Tanpa ini akun kata sandi terkunci permanen | T-03 |
| Langganan dan tagihan simulasi | Guru, admin | Nyata, belum masuk Git | Bangun ulang | Hak paket harus selalu diperiksa | T-04 |
| Sekolah, anggota, undangan | Admin, staf | Nyata | Bangun ulang | Perlu pratinjau undangan sebelum klaim | T-04 |
| Kode undangan bersama dan antrean persetujuan | Admin, guru | Nyata | Tinggalkan | Spec mengikat undangan pada email; kode bersama tidak dapat membuktikan penerima | - |
| Kelas resmi, jadwal, kartu, QR | Staf | Nyata, belum masuk Git | Bangun ulang | Data resmi dinormalkan ke tabel | T-05 |
| Arsip XLSX dan JSON | Admin | Nyata | Bangun ulang | Hak unduh dalam masa unduh | T-05 |
| Kelas pribadi, buku nilai, presensi, jurnal | Guru | Nyata | Bangun ulang | Tetap milik guru | T-06 |
| Ruang Kelas dan portal siswa | Guru, siswa | Nyata | Bangun ulang | Sesi siswa terpisah | T-06b |
| Tugas berstatus draf, waktu mulai tampil, jawaban isian alternatif, ubah judul dan pemetaan setelah dibagikan, kedaluwarsa portal | Guru | API ada, tidak ada layar yang memakainya | Tinggalkan | Tidak pernah dapat dijangkau guru | - |
| Modul Ajar, media, LKPD, ujian | Guru | Nyata | Bangun ulang | Satu tabel media menggantikan tabel per jenis | T-07a sampai T-07e |
| Supervisi, laporan, pustaka, pemantauan | Staf, guru | Nyata | Bangun ulang | Salinan beku dan batas agregat. Guru membukanya di app Guru (ADR-16) | T-08 |
| Pengajuan jadwal, revisi catatan yang sudah dibagikan | Guru, admin | API ada, tidak ada layar yang memakainya | Tinggalkan | Jadwal resmi sudah dikelola sekolah; catatan baru menggantikan revisi | - |
| Pratinjau data contoh pada halaman pemantauan | Staf | Contoh | Tinggalkan | Tampil saat server gagal, sehingga angka karangan terlihat seperti data sekolah | - |
| Operasional Super Admin | Super Admin | Nyata | Bangun ulang | Batas numerik dan pendapatan nyata | T-09 |
| Halaman Super Admin lain | Super Admin | Contoh | Tinggalkan | Hanya tersimpan di browser. Alamatnya dialihkan ke Operasional | T-09 |
| PWA Guru | Guru | Nyata | Bangun ulang | Scope terpasang dipertahankan. Komponennya dipakai bersama app Guru | T-10 |
| Akademik, akreditasi, dokumen, ekskul, kesiswaan, keuangan, kurikulum, layanan, portal orang tua, perpustakaan, PTK, sarpras, SPMB, situs sekolah | Staf | Contoh | Tunda | Tidak ada aturan bisnis atau penyimpanan yang disetujui | Backlog |
| Tab Presensi dan Jadwal portal siswa mode B | Siswa | Contoh | Tinggalkan | Diganti presensi resmi | - |

## Temuan yang mengubah pekerjaan

| Temuan | Jenis | Dampak | Penanganan | Selesai bila |
|---|---|---|---|---|
| Undangan hilang saat tautan verifikasi dibuka di tab baru | Wajib | Guru tidak dapat bergabung | Tujuan disimpan server bersama token verifikasi | Uji verifikasi kembali ke undangan |
| Klaim tidak menampilkan sekolah dan peran | Wajib | Persetujuan tanpa informasi | Endpoint pratinjau setelah login | Uji pratinjau dan email salah |
| Hak paket hanya diperiksa bila flag aktif | Wajib | Fitur terbuka tanpa paket | Pemeriksaan selalu berjalan di Go | Uji penolakan per modul |
| Kirim ulang undangan memaksa cabut dan buat ulang | Perbaikan internal | Langkah admin berlebih | Kirim ulang mengganti rahasia dan masa berlaku | Tautan lama gagal |
| Nilai, presensi, dan jurnal resmi tersimpan sebagai JSON gabungan | Perbaikan internal | Rawan menimpa data | Tabel per catatan dengan constraint | Uji tulis bersamaan |
| Hari berjalan dihitung dengan zona berbeda | Perbaikan internal | Presensi masuk tanggal salah | Zona sekolah untuk data resmi, zona akun untuk kelas pribadi | Uji pergantian hari |
| Kesiapan guru dihitung dari semua perangkat pribadi | Perbaikan internal | Sekolah mengetahui kegiatan yang tidak diajukan guru | Hanya pengajuan yang dihitung | Uji ringkasan dan laporan |
| Panggilan AI gagal tetap menghabiskan kuota | Perbaikan internal | Kuota hilang tanpa hasil | Reservasi dilepas saat provider gagal | Uji kegagalan provider |
| Dialog koreksi jawaban selalu galat (`QUESTION_FORMS is not defined`) | Wajib | Soal uraian tidak bisa dinilai, sehingga nilainya tidak pernah masuk Buku Nilai | Dialog ditulis ulang | Uji browser menilai sampai Buku Nilai |
| Nomor soal pada pembahasan mengikuti acakan percobaan berikutnya | Perbaikan internal | Siswa melihat nomor yang berbeda dari saat mengerjakan | Pembahasan memakai urutan percobaannya sendiri | Uji nomor pembahasan |
| Pendaftar pertama memegang NPSN tanpa bukti | Butuh keputusan | Sekolah asli dapat tertahan | Sengketa tidak diputuskan otomatis | Kebijakan pemilik produk |
| Angka bawaan kuota AI belum pernah ditetapkan | Butuh keputusan | Biaya provider tidak terbatas | Nilai awal konservatif yang dapat diubah Super Admin | Angka disetujui |

## URL lama yang masih dipakai

| URL lama | Tujuan baru | Catatan |
|---|---|---|
| `/masuk`, `/beranda` | Sama | Halaman Guru |
| `/gabung#undangan=...` | Sama di app Sekolah dan Guru | Bagian setelah tanda pagar tidak terkirim ke server. Undangan lama harus dikirim ulang setelah pindah karena format tokennya berbeda |
| `/landing`, `/verifikasi-email` di app Sekolah | `/`, `/daftar/cek-email` | Pengalihan sementara di `next.config.ts` |
| `/buat-media`, `/materi/:id`, `/materi/:id/{reading,slides,song,visual}`, `/bacaan`, `/slide`, `/lagu`, `/visual`, `/ujian?hasil=`, `/lkpd?hasil=&materi=`, `/materi/:id/lkpd`, `/modul-ajar?hasil=&materi=`, `/cetak/modul-ajar?id=`, `/demo?media=` | Sama | `?hasil=` kini memuat ID media. ID salinan bagian materi lama perlu dipetakan saat migrasi data |
| `/ruang`, `/ruang/:kode`, `/ruang/:kode/tugas/:id`, `/ruang-kelas?kelas=&bagikan=&sumber=&media=` | Sama | Kode dan id tugas lama hanya tetap berlaku bila ikut dipindahkan (T-10) |
| `/app/`, `/app/beranda` | Sama | Scope PWA |
| `/app/materi?buka=`, `/app/materi?jenis=mindmap` | `/app/materi/:id`, `?jenis=visual` | Pengalihan sementara di `next.config.ts` |
| `/api/v1/auth/google/callback` | Sama | Callback OAuth web |
| `/app/api/v1/auth/google/pwa/callback` | Sama lewat reverse proxy | Callback OAuth PWA |
| `/api/v1/auth/google/school/callback` | Sama | Callback OAuth Sekolah |
