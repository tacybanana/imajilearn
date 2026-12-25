# Workflow

## Mulai

1. Baca indeks, tracker, dan handoff terakhir. Cocokkan dengan `git status` dan branch.
2. `npm ci`, lalu jalankan PostgreSQL uji dengan `npm run testdb`.
3. Aktifkan skill wajib di [AGENTS.md](../../AGENTS.md).

## Perintah

| Tujuan | Perintah |
|---|---|
| PostgreSQL uji lokal | `npm run testdb` dan `npm run testdb:stop` |
| Uji Go | `npm run test:api` |
| Uji TypeScript | `npm run test:unit` |
| Uji browser | `node --test tests/browser/<app>.test.mjs` dengan app sudah berjalan |
| Perbarui kontrak dan klien | `npm run contract` |
| Tipe dan lint | `npm run typecheck` dan `npm run lint` |
| Build semua app | `npm run build` |
| API lokal | `npm run api` |

PostgreSQL uji memakai `.local/pg` pada port 55441. Set `PG_BIN` bila `initdb` dan `pg_ctl` tidak ada di PATH.

## Tutup pekerjaan

1. Jalankan uji terkait, lalu periksa penolakan akses dan tampilan.
2. Perbarui spec, tracker, dan memory yang terdampak.
3. Refresh graph: `graphify update . --no-cluster`, lalu `graphify cluster-only . --no-label --no-viz`.
4. Buka PR ke `dev`. Jangan merge.

Graph berada di `graphify-out/` pada tiap worktree dan tidak masuk Git. Bila graph belum ada, bangun ulang dengan perintah refresh di atas. Hubungan hasil inferensi harus dicek ke source.
