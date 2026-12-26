# Spec sistem

## Bentuk

Satu API Go modular dan satu PostgreSQL. Frontend Next.js memanggil `/api/v1` pada origin yang sama; reverse proxy produksi atau `rewrites` Next.js meneruskannya ke Go. Setiap app dapat dibangun dan dirilis terpisah.

| Modul Go      | Pemilik data                                         |
| ------------- | ---------------------------------------------------- |
| `accounts`    | Akun, identitas Google, sesi, token email            |
| `billing`     | Paket, tagihan, pembayaran, hak akses paket          |
| `schools`     | Sekolah, anggota, undangan, persetujuan data         |
| `official`    | Kelas resmi, penugasan, jadwal, presensi, arsip      |
| `classroom`   | Kelas pribadi dan buku nilai                         |
| `portal`      | Ruang Kelas: kode, PIN, sesi siswa, tugas, penilaian |
| `studio`      | Modul ajar, media, LKPD, ujian                       |
| `review`      | Pengajuan, catatan, ringkasan, laporan, pustaka      |
| `ops`         | Konsol Super Admin: batas, pemakaian AI, log audit   |

## Kontrak

- Awalan `/api/v1`. Tipe masukan dan keluaran Go menghasilkan `contracts/openapi.yaml`; klien TypeScript dihasilkan dari berkas itu. CI gagal bila salah satunya usang.
- Error: `{"error":{"code","message","fields?","requestId"}}`. `code` stabil untuk mesin; `message` boleh ditampilkan.
- Sumber daya milik tenant lain dijawab 404 supaya keberadaannya tidak bocor. Aktor sah yang tidak punya hak dijawab 403.
- Edit bersamaan memakai `version`. Versi usang dijawab 409 `VERSION_CONFLICT`.

## Akun dan sesi

- Kata sandi memakai scrypt N=32768, r=8, p=1, 64 byte, dalam format `scrypt$N$r$p$salt$hash`. Salt dipakai sebagai teks heksadesimal supaya hash akun lama tetap terbaca.
- Token sesi 32 byte acak. Database hanya menyimpan SHA-256. Batas diam 24 jam, batas mutlak 7 hari.
- Cookie `HttpOnly`, `SameSite=Lax`, dan pada HTTPS memakai awalan `__Host-` serta `Secure`.
- Permintaan yang mengubah data diperiksa dengan `http.CrossOriginProtection`; origin tambahan harus ada di konfigurasi.
- Pembatasan login disimpan di PostgreSQL supaya berlaku lintas proses.
- Tujuan setelah login hanya path internal. Tujuan luar ditolak.

## Langganan dan undangan

- Satu baris `subscriptions` melekat pada satu akun atau satu sekolah. Fase dihitung dari `active_until` oleh jam database: `unpaid`, `active`, `grace` selama tujuh hari, lalu `ended`.
- `billing.Confirm` satu-satunya jalan yang mengaktifkan paket. Konfirmasi ulang tagihan yang sama tidak mengubah apa pun. Perpanjangan sebelum habis menambah masa; perpanjangan setelah habis dimulai dari hari pembayaran.
- `PAYMENTS=closed` menolak pembuatan tagihan. `PAYMENTS=simulation` hanya berjalan di luar produksi dan setiap tagihannya bertanda `simulated`. Tagihan nyata wajib punya nilai rupiah.
- Setiap operasi sekolah memakai `schools.Rule`: peran, fase paket, dan versi persetujuan. Mutasi memeriksa aturan itu lagi setelah baris sekolah terkunci.
- Token undangan 256 bit disimpan sebagai hash. Tautannya hanya muncul pada jawaban pembuatan atau pengiriman ulang. Tautan guru membuka app Guru; tautan admin dan operator membuka app Sekolah.
- Akun lain yang memegang tautan hanya melihat alamat tujuan yang disamarkan, tanpa nama sekolah.

## Pengingat dan operasional platform

- `api notices` mengirim pengingat H-7, hari H, dan akhir masa unduh, serta bukti pembayaran nyata. Paket sekolah dikirimi lewat email semua admin aktif. Tidak ada penjadwal bawaan; siapa pun yang menjadwalkannya memutuskan bahwa email sungguhan boleh keluar.
- Kunci email memuat paket, tanggal berakhir, tahap, dan penerima. Perintah boleh dijalankan berulang tanpa mengirim dua kali, dan perpanjangan memulai rangkaian baru. Masa aktif diperiksa lagi tepat sebelum mengirim.
- Email yang gagal dicoba lagi setelah sepuluh menit, paling lama 23 jam, karena Resend melupakan kunci setelah sehari.
- Paket yang hanya pernah dibayar lewat simulasi tidak dikirimi pengingat bila simulasi tidak aktif, dan tidak pernah mendapat bukti pembayaran.
- `api sweep` menghapus sesi, tautan, dan penghitung yang kedaluwarsa. Perintah ini tidak menyentuh data pengguna.
- Super Admin ditentukan oleh `PLATFORM_ADMIN_IDS`. Akun lain mendapat 404 di semua endpoint `/platform`. Peran ini tidak memberi akses ke sekolah, kelas, siswa, atau dokumen guru.
- Batas sekolah punya versi sendiri, terpisah dari profil. Setiap perubahan mencatat nilai sebelum dan sesudahnya di `platform_events`.
- Pemakaian AI memisahkan token, kredit yang dilaporkan penyedia, dan perkiraan rupiah. Nilai yang tidak dilaporkan tetap kosong, bukan nol.

## Kelas resmi dan jadwal

- Akses kelas dihitung per permintaan. Admin dan operator membaca semua kelas; guru yang ditugaskan mendapat akses `full`; guru yang hanya punya pelajaran terbit mendapat akses `attendance` untuk hari berjalan. Kelas di luar akses dijawab 404.
- Draf dan jadwal terbit disimpan terpisah. Penerbitan menolak benturan kelas, guru, atau ruang serta guru yang sudah keluar, lalu menaikkan versi terbit.
- Zona waktu dapat diubah dari draf jadwal dan langsung berlaku untuk seluruh sekolah.
- Pelajaran berlangsung bila hari, jam, semester, dan hari libur cocok pada zona sekolah menurut jam database. Pemindaian kartu dan QR sesi memeriksa syarat ini di setiap permintaan.
- QR sesi hidup paling lama lima menit atau sampai pelajaran selesai. Versi jadwal, pelajaran, dan hak guru diperiksa lagi saat siswa mencatat hadir, sehingga terbit ulang dan pencabutan hak langsung menggugurkannya.
- Satu status per siswa, kelas, dan tanggal. Pindai hanya menyisipkan Hadir bila belum ada status. Pengisian manual mengirim status yang dilihat guru, dan ditolak bila status itu sudah berubah.
- Kode kartu dan kode pribadi hanya keluar lewat halaman cetak admin. Arsip XLSX dan JSON tidak memuatnya.

## Ruang Kelas dan siswa

- Siswa tidak punya akun. Kode kelas membuka daftar nama pendek, lalu PIN empat angka membuka sesi. Cookie, tabel, dan guard sesi siswa terpisah dari sesi dewasa, dan setiap permintaan memeriksa lagi bahwa kelas terbuka serta siswa masih aktif.
- PIN disimpan sebagai HMAC dengan `STUDENT_PIN_SECRET` dan hanya dikirim satu kali saat diterbitkan. PIN baru dan "Keluar Semua Perangkat" menghapus sesi yang ada. Satu siswa paling banyak masuk di tiga perangkat.
- Soal dan LKPD dibekukan saat dibagikan. Materi menunjuk media tertentu, sehingga media yang dibuat kemudian tidak mengganti bacaan yang sudah dibagikan.
- Isi untuk siswa disalin per kolom yang diizinkan. Kunci, pembahasan, rubrik, dan catatan guru tidak pernah ikut sebelum waktunya, dan rubrik tidak pernah ikut sama sekali.
- Nomor percobaan menjadi kunci pengiriman (`PUT /student/assignments/{id}/attempts/{n}`). Kiriman ulang dengan jawaban yang sama menemukan percobaan yang sudah ada, sedangkan jawaban lain ditolak.
- Nilai masuk Buku Nilai hanya setelah guru menyetujui. Sel yang sudah diubah dengan tangan, dikecualikan, atau punya remedial tidak ditimpa; guru memilih nilai mana yang dipakai.

## Pengajuan, supervisi, dan laporan

- Sekolah tidak pernah membaca perangkat asli guru. Pengajuan dan pustaka menyimpan salinan beku di `frozen_copies`, sehingga perubahan guru setelahnya tidak mengubah yang dilihat sekolah.
- Salinan tidak memuat teks sumber di balik ujian dan LKPD. Pengajuan membawa gambar dan rekaman hingga 25 MB; materi di pustaka hanya membawa teks dan isi media.
- Pengajuan yang ditarik hanya terlihat pemiliknya. Guru yang keluar dari sekolah otomatis menarik semua pengajuannya, sedangkan catatan supervisi dan laporan terkunci tetap milik sekolah.
- Angka kesiapan guru dihitung dari perangkat yang diajukan saja. Jumlah perangkat pribadi tidak dikirim ke sekolah.
- Nilai dan kehadiran berasal dari Kelas Resmi. Kelompok di bawah lima siswa dikirim tanpa angka dan tidak ikut total, sehingga totalnya tidak bisa dipakai menghitung balik.
- Operator melihat rincian per guru hanya bila sekolah membukanya. Laporan memakai pengaturan yang sama untuk semua pembaca.
- Laporan draf dihitung langsung. Penguncian menyimpan hasil hitungnya di baris laporan, dan sejak itu laporan hanya dibaca dari sana. Selama masa unduh, admin hanya melihat laporan terkunci.
- Kop, logo, dan nama kepala sekolah untuk cetakan disimpan di browser per sekolah, tidak di server.

## Verifikasi NPSN

- Nomor NPSN adalah data publik. Berkas buktinya privat: hanya Super Admin yang dapat mengunduhnya, dan isinya dihapus begitu diputuskan atau nama maupun NPSN diganti. Mengganti nama atau NPSN juga membatalkan verifikasi.
- Jenis berkas ditentukan dari isinya, bukan namanya. Server tidak mengurai berkas itu dan selalu mengirimnya sebagai unduhan.
- Keputusan menyertakan waktu kirim bukti, sehingga bukti yang baru diganti tidak ikut disetujui.
- Indeks unik hanya berlaku untuk NPSN terverifikasi.

## Studio dan AI

- Materi berisi teks atau satu berkas PDF/TXT hingga 10 MB dan 100 halaman. PDF dibaca PDFium dalam sandbox WebAssembly tanpa akses berkas. Setiap pekerjaan PDF punya batas waktu, dan satu akun memakai satu dari dua sandbox pada satu waktu. Berkas dengan lebih dari satu juta karakter ditolak.
- Satu baris `media` mewakili satu hasil untuk satu pasangan materi, jenis, dan pilihan halaman. Baris itu juga pekerjaan antrean, sehingga pembuatan berlanjut setelah halaman ditutup atau server dimulai ulang.
- Bagian teks yang sudah jadi dan ID tugas gambar berbayar disimpan. Percobaan ulang tidak membelinya lagi.
- Pesanan lagu ditandai sebelum dikirim. Bila jawabannya tidak jelas, pesanan tidak diulang karena mungkin sudah dibayar. Menunggu rekaman tidak menahan worker.
- Sorotan lirik hanya tampil bila setiap kata yang dinyanyikan cocok dengan lirik.
- Satu media memberi tiga kesempatan membuat ulang gambar. Gambar lama tetap tampil sampai gantinya selesai, dan kegagalan mengembalikan kesempatan serta kuotanya.
- Visual interaktif berasal dari 13 model yang digambar aplikasi. AI hanya memilih model dan menulis keterangan. Setiap keterangan wajib punya kutipan yang benar-benar ada di materi, dan kutipan itu diperiksa server.
- Satu pembuatan memakai satu unit kuota. Unit dicadangkan di bawah kunci baris, dihitung per hari WIB, dan dikembalikan bila penyedia gagal. Kegagalan setelah panggilan berbayar hanya dikembalikan tiga kali per akun per hari. Satu akun memakai paling banyak dua dari empat worker. Guru sekolah memakai batas per orang dan batas sekolah; Guru mandiri memakai batas platform. Nol menutup akses, kosong memakai angka bawaan.
- Ujian, LKPD, dan Modul Ajar memakai satu tabel `documents` dan satu set endpoint yang sama bentuknya. Yang berbeda per jenis hanya aturan isi, jumlah butir, varian salinan, dan generator.
- Dokumen menyimpan salinan teks sumber, sehingga tetap utuh setelah materinya berubah atau dihapus. Pustaka memuat 20 dokumen per jenis.
- Isi tidak dapat disunting selama AI menulis. Guru dapat menghentikannya; bagian yang sudah jadi tetap ada, dan kuota hanya kembali bila belum ada permintaan yang dikirim.
- LKPD punya lima jenis dalam satu bentuk: pengaturan bersama ditambah satu bagian isi milik jenisnya. Batas teks mengikuti kotak cetak dan ditolak server bila terlewati.
- Kisi teka-teki silang hanya dihitung server, juga untuk pratinjau saat guru mengetik (`POST /worksheets/crossword`). Dengan begitu portal siswa kelak dapat menerima kisi tanpa jawabannya.
- Gambar LKPD disimpan terpisah dari teksnya. Bila layanan gambar gagal tiga kali, LKPD tetap selesai dengan bingkai kosong.
- Modul Ajar menyimpan judul lampirannya, sehingga LKPD atau ujian yang sudah dihapus tetap tercantum. Nama guru, sekolah, dan tahun ajaran selalu diisi server.
- Kolom nilai menunjuk ujian atau LKPD asalnya, dan jurnal menunjuk materi, LKPD, serta ujian yang dipakai. Tautan baru harus milik guru itu sendiri. Bila dokumennya dihapus, tautan tetap ada dan ditampilkan sebagai naskah yang sudah dihapus.
- `AI=off` menolak pembuatan. `AI=fixture` menjawab tanpa jaringan dan ditolak di produksi. `AI=live` memakai penyedia dari konfigurasi.
- `ai_calls` mencatat penyedia, model, token yang dilaporkan, dan hasil panggilan, tanpa isi materi.

## Data

- Migrasi SQL maju berada di `apps/api/internal/db/migrations` dan berjalan di bawah advisory lock.
- Uang memakai rupiah bilangan bulat. Waktu memakai `timestamptz`; tanggal kelas memakai `date` pada zona sekolah.
- Transaksi yang menyentuh kursi atau kuota mengunci baris sekolah lebih dahulu.
- Perubahan status, klaim, pembayaran, dan presensi dijaga constraint unik, sehingga percobaan ulang aman.

## PWA

- App terpisah dengan `basePath` `/app`. Manifest mempertahankan `id`, `scope`, dan `start_url` lama supaya aplikasi yang sudah terpasang tidak terpecah menjadi dua.
- Layar memakai komponen app Guru lewat alias `@guru/*`. Yang khusus PWA hanya kerangka, daftar, dan gaya ponsel.
- Halaman yang hanya ada di app Guru, seperti Buku Nilai, dialihkan ke `GURU_ORIGIN` lewat `next.config.ts`.
- Service worker hanya menyimpan halaman offline. Halaman pribadi dan jawaban API selalu diambil dari jaringan. Versi baru menunggu sampai guru menekan "Perbarui aplikasi".
- API dipanggil di `/api/v1` pada origin PWA. `/app/api/v1` tetap diteruskan karena callback Google memakai alamat itu.

## Konfigurasi

`TRUST_PROXY` wajib dipilih di produksi. Isi `true` hanya bila reverse proxy menambahkan atau menimpa `X-Forwarded-For`. Batas per alamat menghitung satu blok /64 untuk IPv6.

Origin, callback OAuth, tujuan email, dan tautan landing divalidasi saat proses dimulai. Produksi menolak berjalan bila secret wajib kosong atau origin bukan HTTPS. Daftar variabel ada di `apps/api/.env.example`.

## Uji

Uji integrasi membuat database acak pada PostgreSQL terisolasi, menjalankan migrasi, lalu menghapus database itu. Uji menolak alamat selain loopback.
