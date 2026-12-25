import { BooksIcon, ChalkboardTeacherIcon, ExamIcon, ListChecksIcon, NotebookIcon, SignInIcon, UserPlusIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { Mascot, Wordmark } from "./brand";
import { MediaShowcase } from "./media-showcase";

const tools = [
  { icon: NotebookIcon, title: "Modul Ajar", body: "Capaian, tujuan, kegiatan, dan asesmen dalam satu dokumen yang bisa diedit dan dicetak." },
  { icon: ListChecksIcon, title: "LKPD", body: "Lembar kegiatan yang bisa dikerjakan siswa di layar atau di kertas." },
  { icon: ExamIcon, title: "Ujian", body: "Soal pilihan ganda dinilai otomatis. Jawaban uraian menunggu penilaianmu." },
];

const roomSteps = [
  { title: "Bagikan kode ruang", body: "Siswa masuk dengan kode, nama, dan PIN. Tidak perlu email siswa." },
  { title: "Beri tugas", body: "Pilih bacaan, LKPD, atau ujian yang sudah kamu siapkan." },
  { title: "Setujui nilai", body: "Nilai masuk ke buku nilai setelah kamu periksa." },
];

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-header">
        <Wordmark width={164} />
        <nav aria-label="Akun">
          <Link className="btn btn-plain" href="/masuk">
            <SignInIcon size={20} aria-hidden /> Masuk
          </Link>
          <Link className="btn btn-primary" href="/daftar">
            <UserPlusIcon size={20} aria-hidden /> Daftar
          </Link>
        </nav>
      </header>
      <main>
        <section className="hero">
          <div>
            <h1>Siapkan pelajaran besok dari satu meja kerja</h1>
            <p>Studio ImajiLearn membantu guru SD menyusun modul ajar, media, LKPD, dan ujian, lalu membagikannya ke ruang kelas.</p>
            <div className="actions">
              <Link className="btn btn-primary btn-large" href="/daftar">
                <UserPlusIcon size={22} aria-hidden /> Daftar
              </Link>
              <Link className="btn btn-large" href="/masuk">
                <SignInIcon size={22} aria-hidden /> Masuk
              </Link>
            </div>
          </div>
          <div className="desk" role="img" aria-label="Contoh modul ajar Daur air untuk kelas 5">
            <article aria-hidden>
              <span className="badge">Data contoh</span>
              <h2>Daur air</h2>
              <p>IPAS, kelas 5, 2 x 35 menit</p>
              <ol>
                <li>
                  <strong>Tujuan</strong> Menjelaskan perubahan wujud air di sekitar rumah
                </li>
                <li>
                  <strong>Kegiatan</strong> Mengamati uap dan tetes air pada gelas tertutup
                </li>
                <li>
                  <strong>Asesmen</strong> Mengurutkan gambar penguapan, awan, dan hujan
                </li>
              </ol>
            </article>
            <Mascot className="desk-mascot" />
          </div>
        </section>

        <section className="band" aria-labelledby="media">
          <h2 id="media">Satu topik, empat cara belajar</h2>
          <MediaShowcase />
        </section>

        <section className="split" aria-labelledby="perangkat">
          <h2 id="perangkat">
            <BooksIcon size={32} aria-hidden /> Perangkat ajar
          </h2>
          <ul className="tool-list">
            {tools.map(({ icon: ToolIcon, title, body }) => (
              <li key={title}>
                <ToolIcon size={28} aria-hidden />
                <div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="split split-soft" aria-labelledby="ruang">
          <h2 id="ruang">
            <ChalkboardTeacherIcon size={32} aria-hidden /> Ruang Kelas
          </h2>
          <ol className="step-list">
            {roomSteps.map(({ title, body }) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="plan" aria-labelledby="paket">
          <div>
            <h2 id="paket">Paket Guru mandiri</h2>
            <p>Studio, kelas pribadi, dan Ruang Kelas untuk satu guru. Diundang sekolah? Pakai email yang diundang, karena paket sekolah sudah mencakup akses Guru.</p>
          </div>
          <Link className="btn btn-primary btn-large" href="/daftar">
            <UserPlusIcon size={22} aria-hidden /> Daftar
          </Link>
        </section>
      </main>
    </div>
  );
}
