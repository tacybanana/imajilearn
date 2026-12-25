import { ArrowSquareOutIcon, BuildingsIcon, ChalkboardTeacherIcon } from "@phosphor-icons/react/ssr";
import { productLinks } from "../links";
import { ProductMockup } from "./product-mockup";

const links = productLinks({ GURU_URL: process.env.GURU_URL, SCHOOL_URL: process.env.SCHOOL_URL });

export default function HomePage() {
  return (
    <div className="page">
      <header>
        {/* eslint-disable-next-line @next/next/no-img-element -- static export serves the SVG as is */}
        <img src="/brand/imajilearn-wordmark.svg" alt="ImajiLearn" width={188} height={40} />
      </header>
      <main>
        <section className="intro" aria-labelledby="title">
          <h1 id="title">Mengajar lebih siap, sekolah lebih rapi</h1>
          <p>Susun bahan ajar dan kelas di ImajiLearn Guru. Atur staf, jadwal, dan presensi di ImajiLearn Sekolah.</p>
          <div className="actions" aria-describedby="new-tab">
            <a className="cta cta-guru" href={links.guru} target="_blank" rel="noopener" aria-describedby="new-tab">
              <ChalkboardTeacherIcon size={22} weight="bold" aria-hidden />
              Untuk Guru
            </a>
            <a className="cta cta-school" href={links.school} target="_blank" rel="noopener" aria-describedby="new-tab">
              <BuildingsIcon size={22} weight="bold" aria-hidden />
              Untuk Sekolah
            </a>
          </div>
          <p className="hint" id="new-tab">
            <ArrowSquareOutIcon size={16} aria-hidden />
            Terbuka di tab baru
          </p>
        </section>
        <ProductMockup />
      </main>
    </div>
  );
}
