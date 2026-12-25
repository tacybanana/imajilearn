import "@fontsource-variable/geist/wght.css";
import "@fontsource-variable/geist-mono/wght.css";
import "@fontsource-variable/inter-tight/wght.css";
import { ArrowRightIcon, ArrowUpIcon } from "@phosphor-icons/react/ssr";
import { SmoothScroll } from "@imajilearn/ui/smooth-scroll";
import type { Viewport } from "next";
import Link from "next/link";
import { DoneChart, ReadyChart } from "./landing/charts";
import { register } from "./landing/content";
import { DotButton } from "./landing/dot-button";
import { Faq } from "./landing/faq";
import "./landing/landing.css";
import { ActivityFeed, DocumentFlow } from "./landing/live-cards";
import { Logo } from "./landing/logo";
import { Mockup } from "./landing/mockup";
import { Nav } from "./landing/nav";
import { Needs } from "./landing/needs";
import { Plans } from "./landing/plans";
import { Scene } from "./landing/scene";
import { Schools } from "./landing/schools";
import { ThemeRoot } from "./landing/theme";
import { Wordmark } from "./landing/wordmark";

export const viewport: Viewport = { themeColor: "#010101", viewportFit: "cover" };

const points = [
  ["Susun", "Guru menyiapkan Modul Ajar dan LKPD, lalu mengajukannya ke sekolah dari akun yang sama."],
  ["Supervisi", "Kepala Sekolah meninjau dokumen yang diajukan, memberi catatan, dan menyetujuinya."],
  ["Laporkan", "Sekolah mengunci laporan semester dan mengunduh arsip kelas."],
];

const features = [
  [
    "Pemantauan",
    "Pemantauan & supervisi guru",
    "Lihat pemakaian ImajiLearn per guru, buka perangkat ajar yang diajukan tanpa mengubahnya, lalu catat supervisi dan terima tanggapan guru.",
  ],
  ["Jadwal", "Jadwal resmi tanpa benturan", "Susun jadwal per semester. Benturan guru, kelas, dan ruang ditolak, lalu jadwal muncul di akun guru yang ditugaskan."],
  ["Kelas", "Kelas resmi & presensi", "Daftar siswa, nilai, dan jurnal tetap di sekolah. Presensi dicatat dari kartu siswa, QR sesi, atau diisi manual."],
  ["Pelaporan", "Laporan terkunci & arsip", "Kunci laporan semester agar angkanya tidak berubah, lalu unduh arsip kelas sebagai XLSX atau JSON."],
];

const footer = [
  [
    "Platform",
    [
      ["#tentang", "Tentang"],
      ["#platform", "Platform"],
      ["#sekolah", "Sekolah"],
      ["#harga", "Harga"],
    ],
  ],
  [
    "Dashboard",
    [
      ["#cakupan", "Cakupan"],
      ["#skenario", "Skenario"],
    ],
  ],
  [
    "Akun",
    [
      [register, "Daftarkan sekolah"],
      ["/masuk", "Masuk"],
    ],
  ],
  ["Bantuan", [["#faq", "Pertanyaan umum"]]],
] as const;

function Heading({ id, tag, title, children }: { id: string; tag: string; title: string; children: React.ReactNode }) {
  return (
    <div className="heading-center">
      <span className="tag">{tag}</span>
      <h2 id={id}>{title}</h2>
      <p>{children}</p>
    </div>
  );
}

export default function LandingPage() {
  return (
    <ThemeRoot>
      <SmoothScroll offset={-48} />
      <Nav />
      <main id="mulai">
        <section className="hero">
          <Scene name="cloth" />
          <div className="rail">
            <a href="#sekolah" className="hero-news">
              <code>Baru</code> <span>Pustaka Bersama untuk guru</span> <ArrowRightIcon size={12} aria-hidden />
            </a>
            <h1>Satu platform untuk semua jenjang sekolah</h1>
            <p>
              ImajiLearn Sekolah menyatukan jadwal, kelas resmi, dan pemantauan pembelajaran TK/PAUD, SD/MI, SMP/MTs, hingga SMA/SMK untuk Kepala Sekolah, Operator/TU, dan Guru.
            </p>
            <div className="buttons">
              <DotButton href={register}>Daftarkan Sekolah</DotButton>
              <DotButton href="#cakupan" plain>
                Lihat Pratinjau
              </DotButton>
            </div>
          </div>
        </section>

        <section className="about" id="tentang" aria-labelledby="tentang-title">
          <div className="rail">
            <div>
              <span className="tag">Tentang ImajiLearn Sekolah</span>
              <h2 id="tentang-title">Dari dokumen guru sampai laporan sekolah, dalam satu alur</h2>
              <p>
                Modul Ajar, LKPD, catatan supervisi, dan nilai sering tersimpan di tempat yang berbeda. Saat laporan harus dibuat, Operator/TU mengumpulkannya satu per satu dari
                guru dan Kepala Sekolah.
              </p>
              <p>
                Di ImajiLearn Sekolah, guru mengajukan dokumen langsung ke sekolah. Kepala Sekolah meninjau dan menyetujuinya, lalu angkanya masuk ke laporan semester yang dikunci.
              </p>
              <ul className="points">
                {points.map(([name, text]) => (
                  <li key={name}>
                    <code>{name}</code>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
            <div className="about-art">
              <Scene name="globe" />
              <DocumentFlow />
              <ActivityFeed />
            </div>
          </div>
        </section>

        <section className="platform" id="platform" aria-labelledby="platform-title">
          <div className="platform-grid">
            <div className="platform-intro">
              <span className="tag">Platform</span>
              <div>
                <h2 id="platform-title">Satu dashboard untuk memantau pembelajaran dan membereskan catatan sekolah</h2>
                <p>Lihat kesiapan perangkat ajar, adopsi guru, serta ketuntasan KKTP dan kehadiran per kelas. Nilai agregat baru tampil jika datanya mencakup minimal 5 siswa.</p>
              </div>
            </div>
            <figure>
              <span className="pin">Pantau</span>
              <ReadyChart />
              <figcaption>Data contoh. Biru untuk modul ajar, LKPD, dan ujian; abu-abu untuk jurnal mengajar.</figcaption>
            </figure>
            <figure>
              <span className="pin">Tuntaskan</span>
              <DoneChart />
              <figcaption>Data contoh. Presensi dan supervisi di bawah; berkas dan laporan terkunci di atasnya.</figcaption>
            </figure>
            {features.map(([kind, title, text], index) => (
              <article key={kind}>
                <code>
                  0{index + 1} · {kind}
                </code>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="cakupan" aria-labelledby="cakupan-title">
          <Heading id="cakupan-title" tag="Cakupan dashboard" title="Satu dashboard untuk jadwal, kelas, dan laporan sekolah">
            Dari TK/PAUD hingga SMA/SMK: anggota, jadwal, kelas resmi, presensi, supervisi, pustaka bersama, dan laporan.
          </Heading>
          <Mockup />
          <div className="rail row-cta">
            <p>Isi profil sekolah, lalu undang guru dan operator.</p>
            <DotButton href={register}>Buat sekolah baru</DotButton>
          </div>
        </section>

        <section id="sekolah" aria-labelledby="sekolah-title">
          <Heading id="sekolah-title" tag="Sekolah" title="Dibuat untuk sekolah dari TK hingga SMA/SMK di seluruh Indonesia.">
            ImajiLearn Sekolah menyatukan guru, operator tata usaha, dan kepala sekolah dalam satu ruang kerja. Klik sekolah contoh untuk melihat kegunaannya.
          </Heading>
          <Schools />
          <div className="center-cta">
            <DotButton href="#cakupan">Lihat dashboard</DotButton>
          </div>
        </section>

        <section id="skenario" aria-labelledby="skenario-title">
          <Heading id="skenario-title" tag="Skenario contoh" title="Enam kebutuhan sekolah, satu dashboard">
            Dari TK hingga SMA/SMK. Pilih sekolah contoh untuk melihat kebutuhannya dan fitur yang menjawabnya.
          </Heading>
          <Needs />
        </section>

        <Plans />

        <section className="faq" id="faq" aria-labelledby="faq-title">
          <div className="rail">
            <Faq />
          </div>
        </section>

        <section className="closing" aria-labelledby="closing-title">
          <Scene name="dome" />
          <span className="tag">Mulai</span>
          <h2 id="closing-title">Siap merapikan administrasi sekolah Anda?</h2>
          <div className="buttons">
            <DotButton href={register}>Daftarkan Sekolah</DotButton>
            <DotButton href="/masuk" plain>
              Masuk
            </DotButton>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="rail footer-links">
          <div>
            <a href="#mulai" className="footer-logo">
              <Logo /> imajilearn
            </a>
            <p>Jadwal, kelas, dan pemantauan TK hingga SMA/SMK dalam satu tempat.</p>
          </div>
          {footer.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <h3>{title}</h3>
              {links.map(([href, label]) => (
                <Link key={label} href={href}>
                  {label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="rail footer-end">
          <span>© {new Date().getFullYear()} ImajiLearn</span>
          <Link href={register} className="footer-open">
            <i className="live-dot" /> Pendaftaran sekolah dibuka
          </Link>
          <a href="#mulai">
            <code>
              Kembali ke atas <ArrowUpIcon size={14} aria-hidden />
            </code>
          </a>
        </div>
        <Wordmark />
      </footer>
    </ThemeRoot>
  );
}
