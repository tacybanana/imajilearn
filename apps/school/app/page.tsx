import { BuildingsIcon, CheckIcon, ClipboardTextIcon, EyeSlashIcon, LockSimpleIcon, SignInIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { Brand } from "./brand";
import { TimetableDemo } from "./timetable-demo";

const day = [
  { time: "07.00", title: "Jadwal terbit", body: "Guru melihat kelas hari ini di akunnya. Benturan guru, kelas, dan ruang ditolak sebelum terbit." },
  { time: "07.10", title: "Presensi masuk", body: "Guru memindai kartu siswa atau menampilkan QR sesi. Sakit dan izin yang sudah dicatat tidak tertimpa." },
  { time: "10.30", title: "Jurnal dan nilai", body: "Guru mengisi kelas yang ditugaskan. Saat penugasan berganti, catatannya tetap di sekolah." },
  { time: "13.00", title: "Supervisi", body: "Kepala sekolah membaca salinan yang diajukan guru, lalu menulis catatan pada versi itu." },
  { time: "Akhir semester", title: "Laporan dikunci", body: "Angka laporan berhenti berubah. Arsip dapat diunduh sebagai XLSX dan JSON." },
];

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-header wrap">
        <Brand />
        <nav aria-label="Akun">
          <Link className="btn btn-plain" href="/masuk">
            <SignInIcon size={20} aria-hidden /> Masuk
          </Link>
        </nav>
      </header>
      <main>
        <section className="hero wrap">
          <div>
            <h1>Jadwal, presensi, dan supervisi dalam satu catatan sekolah</h1>
            <p>Untuk admin, operator, dan guru SD yang ingin berhenti menyalin data dari satu berkas ke berkas lain.</p>
            <div className="actions">
              <Link className="btn btn-primary btn-large" href="/daftar?lanjut=%2Fbaru">
                <BuildingsIcon size={22} aria-hidden /> Daftarkan sekolah
              </Link>
              <Link className="btn btn-large" href="/masuk">
                <SignInIcon size={22} aria-hidden /> Masuk
              </Link>
            </div>
          </div>
          <TimetableDemo />
        </section>

        <section className="day" aria-labelledby="hari">
          <div className="wrap">
            <h2 id="hari">Dari bel masuk sampai laporan semester</h2>
            <ol>
              {day.map(({ time, title, body }) => (
                <li key={time}>
                  <span>{time}</span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="boundary wrap" aria-labelledby="batas">
          <h2 id="batas">Sekolah melihat yang resmi, guru memegang yang pribadi</h2>
          <div>
            <h3>
              <ClipboardTextIcon size={24} aria-hidden /> Catatan sekolah
            </h3>
            <ul>
              <li>
                <CheckIcon size={18} aria-hidden /> Kelas resmi, jadwal, dan penugasan
              </li>
              <li>
                <CheckIcon size={18} aria-hidden /> Presensi, nilai, dan jurnal kelas resmi
              </li>
              <li>
                <CheckIcon size={18} aria-hidden /> Salinan yang diajukan guru
              </li>
            </ul>
          </div>
          <div>
            <h3>
              <LockSimpleIcon size={24} aria-hidden /> Milik guru
            </h3>
            <ul>
              <li>
                <EyeSlashIcon size={18} aria-hidden /> Kelas pribadi dan siswanya
              </li>
              <li>
                <EyeSlashIcon size={18} aria-hidden /> Modul ajar, media, LKPD, dan ujian
              </li>
            </ul>
          </div>
        </section>

        <section className="offer" aria-labelledby="paket">
          <div className="wrap">
            <div>
              <h2 id="paket">Satu paket untuk sekolah dan gurunya</h2>
              <p>Paket Sekolah dimulai dengan 20 kursi staf untuk admin, operator, dan guru. Guru yang menerima undangan langsung memakai ImajiLearn Guru tanpa paket terpisah.</p>
            </div>
            <Link className="btn btn-large" href="/daftar?lanjut=%2Fbaru">
              <BuildingsIcon size={22} aria-hidden /> Daftarkan sekolah
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
