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

## Pelajaran

- Data operasional terbaru produk lama hanya ada sebagai perubahan lokal, bukan di remote. Jangan menganggap skema produksi sama dengan source lokal.
- Uji lama mencatat 855 lulus, 1 gagal karena harapan menu usang, dan 14 dilewati karena tanpa PostgreSQL.

## Handoff

### Bootstrap

Kerangka repository, API, kontrak, dan CI dibuat. Lanjutkan ke T-02 dan T-03.
