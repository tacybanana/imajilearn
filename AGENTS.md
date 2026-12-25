# ImajiLearn: petunjuk agen

Mulai dari [docs/00-index.md](docs/00-index.md). Lanjutkan ke [tracker](docs/tasks/TASKS.md), handoff terakhir di [memory](docs/agents/14-project-memory.md), lalu [aturan proyek](docs/agents/00-project-rules.md) dan [workflow](docs/agents/15-workflow.md).

## Wajib sebelum menulis logic

1. Aktifkan Karpathy Guidelines, Ponytail (full), dan Elephant-Goldfish Model.
2. UI, copy antarmuka, atau audit tampilan: baca skill `ilyas-ui-ux` dan `modern-web-guidance`.
3. Komentar kode mengikuti `antislop-code`: tulis alasan, invariant, atau kasus tepi.
4. Baca graph sebelum mencari luas: `graphify query "<pertanyaan>"`. Cocokkan hasilnya dengan source.

## Batas tetap

- Go menegakkan akses, langganan, kuota, dan kepemilikan sekolah. Menu yang disembunyikan bukan pengaman.
- Source aplikasi lama hanya bahan baca. Jangan menyalin handler, komponen besar, atau skema lama.
- Repo ini publik. Jangan commit secret, data pribadi, data siswa, atau path lokal. Catatan privat masuk ke `docs/local/`.
- Merge, rilis ke `main`, deploy, DNS, migrasi data kerja, pembayaran nyata, dan email sungguhan butuh izin eksplisit.
- Jangan force-push. Satu fitur, satu branch dari `dev`, satu PR ke `dev`.

## Selesai berarti

- Acceptance di spec terpenuhi, uji relevan lulus, penolakan akses ikut diuji.
- `contracts/openapi.yaml` dan klien TypeScript hasil generate cocok dengan API.
- Tracker, memory, dan spec yang terdampak ikut diperbarui.
- Graph di-refresh setelah perubahan modul, kontrak, skema, atau arsitektur.
