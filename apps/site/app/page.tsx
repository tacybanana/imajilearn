import { GraduationCapIcon, SchoolIcon } from "lucide-react";
import { productLinks } from "../links";

const links = productLinks({ GURU_URL: process.env.GURU_URL, SCHOOL_URL: process.env.SCHOOL_URL });

const products = [
  { href: links.guru, Icon: GraduationCapIcon, name: "ImajiLearn Guru", detail: "Buat perangkat ajar, jalankan kelas, dan kelola penilaian." },
  { href: links.school, Icon: SchoolIcon, name: "ImajiLearn Sekolah", detail: "Kelola administrasi, supervisi, dan pelaporan sekolah." },
];

export default function HubPage() {
  return (
    <main className="hub">
      <header>
        {/* eslint-disable @next/next/no-img-element -- static export serves the SVG as is */}
        <img src="/brand/imajilearn-mark.svg" width={44} height={44} alt="" />
        <img src="/brand/imajilearn-wordmark.svg" width={134} height={29} alt="ImajiLearn" />
        {/* eslint-enable @next/next/no-img-element */}
      </header>
      <h1>Untuk guru dan sekolah</h1>
      <div className="hub-grid">
        {products.map(({ href, Icon, name, detail }) => (
          <a key={name} href={href} className="hub-card" target="_blank" rel="noopener" aria-describedby="new-tab">
            <Icon size={30} aria-hidden />
            <h2>{name}</h2>
            <p>{detail}</p>
          </a>
        ))}
      </div>
      <p id="new-tab" hidden>
        Terbuka di tab baru
      </p>
    </main>
  );
}
