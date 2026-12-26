# Rencana migrasi data

Status: **rencana saja**. Tidak ada skrip yang dijalankan dan database kerja belum pernah dibuka. Pelaksanaan menunggu izin pemilik produk.

Sumber pemetaan ini adalah skema lokal produk lama. Skema produksi belum diperiksa dan mungkin berbeda, karena sebagian perubahan terbaru hanya ada di komputer lokal.

## Prinsip

- Database lama hanya dibaca. Impor masuk ke database baru yang kosong.
- ID lama dipertahankan. Tautan, ekspor, dan relasi tetap cocok, dan impor yang diulang menghasilkan data yang sama.
- Baris yang melanggar aturan baru tidak diperbaiki diam-diam. Baris itu dicatat di daftar pengecualian untuk diputuskan.
- Laporan impor hanya memuat jumlah dan ID, tanpa nama siswa, nilai, atau email.

## Pemetaan

### Akun dan paket

| Lama | Baru | Perlakuan |
|---|---|---|
| `Teacher` | `accounts` | Disalin. Hash kata sandi memakai format scrypt yang sama, jadi kata sandi tetap berlaku |
| `Teacher` tanpa `emailVerifiedAt` | - | Tidak diimpor. Pemilik email mendaftar ulang (ADR-07) |
| `GoogleIdentity` | `google_identities` | `sub` disalin apa adanya |
| `Session`, `GoogleOAuthFlow`, `RateLimit`, `Idempotency` | - | Ditinggalkan. Semua orang masuk ulang satu kali |
| `ProductSubscription` | `subscriptions` | Disalin beserta `activeUntil`. `seatLimit` pindah ke `schools.seat_limit` bila bukan 20 |
| `PlatformInvoice` | `invoices` | Disalin dengan tanda `simulated` yang sama. Tagihan simulasi tidak pernah menjadi pendapatan |
| `PlatformBillingMail` | - | Ditinggalkan. Format kuncinya berbeda; lihat bagian Risiko |
| `PlatformAiCall` | - | Ditinggalkan. Pemakaian bulan berjalan dihitung mulai dari nol |

### Sekolah

| Lama | Baru | Perlakuan |
|---|---|---|
| `School`, `PlatformSchoolLimit` | `schools` | Digabung. NPSN masuk sebagai belum terverifikasi. `operatorCanViewTeacherKpi` menjadi `operator_sees_teachers` |
| `SchoolMembership` aktif dan berakhir | `memberships` | Disalin. Status menunggu persetujuan tidak punya padanan dan masuk daftar pengecualian |
| `SchoolInvitation` | - | Ditinggalkan. Format token berbeda, jadi undangan yang masih terbuka dikirim ulang |
| `SchoolOfficialClass`, `SchoolOfficialStudent` | `official_classes`, `official_students` | Disalin. Kode kartu ikut disalin, sehingga kartu cetak tetap bisa dipindai |
| `SchoolOfficialRecord` (JSON gabungan) | `official_attendance`, `official_assessments`, `official_scores`, `official_journals` | Dipecah per siswa dan per tanggal. Bila satu siswa punya dua status pada tanggal yang sama, keduanya masuk daftar pengecualian |
| `SchoolTimetable` | `timetables`, `lessons`, `timetable_days_off` | Draf dan versi terbit dipecah menjadi baris |
| `SchoolAttendanceSession` | - | Ditinggalkan. Sesi hanya hidup lima menit |
| `SchoolAuditEvent` | `school_events` | Disalin bila tindakannya dikenal |
| `SchoolSubmission`, `SchoolSubmissionAsset` | `frozen_copies`, `frozen_files`, `submissions` | Isi diubah ke bentuk `Copy`. Pengajuan jenis `SCHEDULE` masuk daftar pengecualian |
| `SupervisionNote` | `supervision_notes` | Disalin. Revisi atas catatan lain digabung ke catatan terbarunya |
| `SchoolReport` terkunci | `school_reports` | Angka disalin ke bentuk baru. Total lama ikut disimpan untuk dibandingkan |
| `SchoolLibraryItem` | `frozen_copies`, `library_items` | Isi diubah ke bentuk `Copy` |

### Kelas pribadi dan Ruang Kelas

| Lama | Baru | Perlakuan |
|---|---|---|
| `Folder` | `subjects` | Disalin |
| `Classroom`, `Student` | `classrooms`, `students` | Disalin |
| `SubjectGradingConfig`, `AssessmentItem`, `StudentScore`, `StudentDescription` | `gradebooks`, `assessments`, `scores`, `score_descriptions` | Disalin. Nilai akhir dihitung ulang oleh Go dan dibandingkan dengan hasil lama |
| `AttendanceSheet`, `AttendanceMark`, `TeachingLog`, `StudentNote` | `attendance_sheets`, `attendance_marks`, `teaching_logs`, `student_notes` | Disalin |
| `ScheduleTerm`, `ScheduleSlot` | `schedule_slots` | Tahun dan semester pindah ke setiap baris |
| `ClassroomPortal` | `portals` | Kode kelas disalin. Abjad dan panjangnya sama |
| `StudentCredential` | - | Ditinggalkan. PIN terikat pada secret lama, jadi guru menerbitkan kartu PIN baru |
| `StudentSession` | - | Ditinggalkan |
| `ClassAssignment`, `AssignmentSubmission` | `class_assignments`, `class_submissions` | ID disalin supaya tautan tugas tetap berlaku. Isi beku diubah ke bentuk baru. Percobaan yang belum dikirim ditinggalkan |

### Studio

| Lama | Baru | Perlakuan |
|---|---|---|
| `Material` tanpa `parentId` | `materials`, `material_files` | Disalin. Jumlah halaman dibaca ulang dari PDF |
| `Material` dengan `parentId` | pilihan halaman pada `media.pages` | Bagian materi bukan lagi materi sendiri. Pasangan ID lama ke materi induk dan halaman disimpan di tabel bantu, lalu dipakai jurnal, tugas, dan penilaian |
| `MaterialReading`, `MaterialSlideDeck`, `MaterialSong`, `MaterialVisual` beserta gambar dan rekaman | `media`, `media_pictures`, `media_songs` | Hanya yang sudah selesai. ID media baru dibuat dari ID materi dan jenisnya, sehingga impor ulang memberi ID yang sama |
| `ExamDocument`, `LkpdDocument`, `LkpdIllustration`, `LessonPlan` | `documents`, `document_pictures` | ID disalin supaya `?hasil=` tetap berlaku |
| `MediaDraft`, `MediaPreference` | - | Ditinggalkan |

## Langkah

1. **Periksa skema produksi** dan bandingkan dengan tabel di atas. Perbaiki rencana ini lebih dulu bila berbeda.
2. **Latihan** pada salinan database lama yang terenkripsi dan terisolasi. Ulangi sampai daftar pengecualian habis atau sudah diputuskan.
3. **Bekukan** produk lama ke mode baca saja, lalu buat cadangan dan uji pemulihannya.
4. **Impor** ke database baru, jalankan pemeriksaan, dan simpan laporannya.
5. **Pindahkan** reverse proxy ke aplikasi baru setelah pemeriksaan lulus dan pemilik produk menyetujuinya.
6. **Pantau** login, presensi, dan kiriman tugas siswa pada hari pertama.

Kembali ke produk lama dilakukan dengan mengarahkan lagi reverse proxy. Data yang masuk setelah pemindahan tidak ikut kembali, jadi batas waktu untuk mundur perlu ditentukan sebelum langkah 5.

## Pemeriksaan setelah impor

- Jumlah baris per tabel cocok, setelah dikurangi yang sengaja ditinggalkan dan daftar pengecualian.
- Nilai akhir, rekap presensi, dan total laporan terkunci sama dengan hasil lama untuk setiap kelas.
- Dua sekolah contoh diuji untuk isolasi data, dan satu akun contoh masuk dengan kata sandi lamanya.
- Satu kartu presensi cetak, satu tautan tugas, dan satu tautan hasil ujian lama terbuka.

## Risiko dan keputusan

| Hal | Dampak | Butuh keputusan |
|---|---|---|
| Aplikasi PWA yang terpasang | Tetap satu aplikasi selama origin, `/app/`, dan `id` manifest sama. Service worker lama diganti versi baru | - |
| Pengingat langganan pertama setelah pindah | Bisa mengulang pengingat yang sudah dikirim sistem lama | Tandai tahap berjalan sebagai terkirim, atau terima satu pengingat ulang |
| Semua PIN siswa berubah | Guru mencetak ulang kartu PIN | Waktu pemindahan, sebaiknya saat libur |
| Akun yang belum memverifikasi email | Harus mendaftar ulang | Setuju atau kirim tautan verifikasi baru |
| Retensi database lama | Berisi data siswa | Lama penyimpanan dan cara menghapusnya (D-04) |
