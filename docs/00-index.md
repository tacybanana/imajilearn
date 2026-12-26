# Indeks dokumentasi

Mode Blueprint: **Lean**, dengan rincian tambahan untuk akun, akses, pembayaran, dan data siswa.

| Kebutuhan | Dokumen |
|---|---|
| Kebutuhan, aturan, dan acceptance | [Spec produk](specs/01-produk.md) |
| Arsitektur, kontrak API, data, keamanan | [Spec sistem](specs/02-sistem.md) |
| Fitur lama, status nyata atau contoh, keputusan | [Inventaris](specs/03-inventaris.md) |
| WBS dan urutan PR | [Rencana](plans/01-wbs.md) |
| Pemindahan data dari produk lama | [Rencana migrasi](plans/02-migrasi-data.md) |
| Status dan bukti | [Tracker](tasks/TASKS.md) |
| Aturan kerja | [Aturan proyek](agents/00-project-rules.md) |
| Keputusan, risiko, handoff | [Memory](agents/14-project-memory.md) |
| Perintah dan alur harian | [Workflow](agents/15-workflow.md) |

## Peta repository

| Path | Isi |
|---|---|
| `apps/site` | Landing utama |
| `apps/guru` | Landing Guru, workspace guru, portal siswa |
| `apps/school` | Landing Sekolah, dashboard sekolah, Super Admin |
| `apps/pwa` | Aplikasi terpasang untuk guru, scope `/app/` |
| `apps/api` | API Go, migrasi SQL, uji integrasi |
| `contracts/openapi.yaml` | Kontrak HTTP yang dihasilkan dari tipe Go |
| `packages/api-client` | Klien TypeScript dari kontrak |
| `packages/ui` | Komponen dan alur akun yang dipakai lebih dari satu app |

Folder app dibuat saat fiturnya dikerjakan. Data privat dan catatan lokal berada di `docs/local/` yang tidak masuk Git.
