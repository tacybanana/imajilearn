# Aturan proyek

## Kode

- Tulis ulang dari kebutuhan. Source lama dipakai untuk memahami perilaku, bukan disalin.
- Modul Go memiliki tabelnya. Modul lain memanggil fungsi publiknya, bukan membaca tabelnya langsung.
- Pakai pustaka standar lebih dahulu. Dependensi baru perlu alasan di memory.
- TypeScript strict. Tipe API berasal dari `packages/api-client`, bukan ditulis ulang.
- `packages/ui` hanya memuat kode yang dipakai minimal dua app.

## Keamanan

- Setiap endpoint menyebut aktornya. Pengecualian publik ditulis jelas di operasi.
- Query data tenant selalu memuat `school_id` atau `account_id` pemiliknya.
- Log memuat ID permintaan, rute, status, dan durasi. Log tidak memuat isi permintaan, token, email, atau nama siswa.
- Data uji selalu sintetis.

## Antarmuka

- Copy fungsional, singkat, dan sentence case. Data contoh diberi satu label.
- Tampilkan keadaan kosong, memuat, gagal, dan tanpa akses sebagai keadaan berbeda.
- Periksa 1366x768, 1280x600, dan ponsel 390 px. Hormati `prefers-reduced-motion`.

## Git

- Branch mengikuti Conventional Branch: `feat/`, `fix/`, `hotfix/`, `chore/`, `docs/`, `refactor/`, `test/`, atau `release/`, lalu nama kebab-case. Jangan memakai nama agen.
- Commit dan judul PR mengikuti Conventional Commits 1.0.0: `type(scope): deskripsi` dalam bahasa Inggris, huruf kecil, bentuk perintah, tanpa titik, maksimal 72 karakter. Perubahan yang merusak kontrak memakai `!`.
- Base PR selalu `dev`.
- Badan PR memuat ID task, perubahan perilaku dan akses, dampak API dan data, bukti uji, tangkapan layar untuk UI, batas uji, dan ketergantungan antar PR.
