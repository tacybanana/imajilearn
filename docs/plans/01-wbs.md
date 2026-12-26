# WBS dan urutan PR

Tiap paket kerja menghasilkan satu PR ke `dev`. Branch bertumpuk menurut urutan tabel supaya kontrak, migrasi, dan tracker tidak saling bertabrakan. PR memuat commit induknya sampai induk digabung.

| WP | Branch | Hasil | Bergantung pada | Kebutuhan |
|---|---|---|---|---|
| T-01 | `chore/bootstrap` | Blueprint, workspace, kerangka API, kontrak, CI | - | Fondasi |
| T-02 | `feat/landing-hub` | Landing utama | T-01 | REQ-SITE-01 |
| T-03 | `feat/accounts` | Akun, verifikasi, Google, pemulihan, landing dan auth Guru | T-01 | REQ-ACC, REQ-SITE-02 |
| T-04 | `feat/school-invitations` | Langganan, sekolah, undangan, landing dan dashboard Sekolah | T-03 | REQ-SUB, REQ-SCH |
| T-05 | `feat/official-timetable` | Kelas resmi, jadwal, presensi, ekspor | T-04 | REQ-CLS, REQ-TTB, REQ-ATT, REQ-EXP |
| T-06 | `feat/personal-classes` | Kelas pribadi | T-04 | REQ-CLR-01, REQ-CLS-02 |
| T-07a | `feat/studio-materials` | Materi, bacaan bergambar, adapter dan kuota AI | T-06 | REQ-STD-01, REQ-OPS-02 |
| T-07b | `feat/studio-media` | Slide dan lagu | T-07a | REQ-STD-01 |
| T-07f | `feat/interactive-visuals` | Visual interaktif dan demo tanpa akun | T-07b | REQ-STD-01 |
| T-07e | `feat/exams` | Soal dan ujian, fondasi dokumen | T-07a | REQ-STD-02 |
| T-07d | `feat/worksheets` | LKPD | T-07e | REQ-STD-02 |
| T-07g | `feat/class-documents` | Naskah dan materi pada nilai, remedial, dan jurnal mengajar | T-07d, T-07e | REQ-CLR-01 |
| T-07c | `feat/lesson-plans` | Modul Ajar dengan lampiran LKPD dan ujian | T-07g | REQ-STD-01 |
| T-06b | `feat/classroom-portal` | Ruang Kelas dan portal siswa | T-06, T-07 | REQ-CLR-02, REQ-CLR-03, REQ-ACC-05 |
| T-08 | `feat/supervision-reports` | Pengajuan, supervisi, laporan, pustaka | T-05, T-06, T-07 | REQ-SPV, REQ-RPT |
| T-09 | `feat/platform-operations` | Super Admin dan pengingat | T-04, T-07 | REQ-OPS, REQ-SUB-03 |
| T-10 | `feat/pwa-and-migration` | PWA, uji ujung ke ujung, rencana migrasi data | Semua | REQ-PWA-01 |
