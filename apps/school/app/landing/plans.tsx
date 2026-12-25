import { register } from "./content";
import { DotButton } from "./dot-button";

const terms = [
  ["Lingkup", "per sekolah"],
  ["Peran", "admin · operator · guru"],
  ["Kursi", "ditetapkan pada paket"],
];

const tiers = [
  {
    name: "Anggota Sekolah",
    note: "01",
    about: "Untuk guru dan operator yang sekolahnya sudah terdaftar.",
    price: "Undangan",
    unit: "lewat email dari admin sekolah",
    button: "Masuk Dashboard",
    href: "/masuk",
    includes: ["Akses sesuai peran", "Pengajuan perangkat ajar", "Pustaka bersama guru"],
  },
  {
    name: "Paket Sekolah (TK – SMA/SMK)",
    note: "02 — utama",
    about: "Untuk satu sekolah negeri atau swasta.",
    price: "1 Unit",
    unit: "per sekolah · tarif belum diumumkan",
    button: "Daftarkan Sekolah",
    href: register,
    includes: ["Jadwal resmi", "Kelas resmi & presensi", "Pemantauan guru", "Supervisi & laporan", "Pustaka bersama", "Akses aplikasi Guru"],
  },
  {
    name: "Paket Yayasan / Multi-Jenjang",
    note: "03 — rencana",
    about: "Untuk yayasan dengan beberapa sekolah. Belum dibuka.",
    price: "2+ Unit",
    unit: "multi-sekolah · tarif belum diumumkan",
    button: "Daftarkan Sekolah",
    href: register,
    includes: ["Setiap sekolah punya paket sendiri", "Data antar sekolah tetap terpisah"],
  },
];

const chart = 208;
const cell = 6;
const rise = (x: number) => 24 + 176 * x ** 1.7;
const columns = Array.from({ length: 80 }, (_, index) => index / 80);
/** Steps of whole dots, so the clip never halves a row. */
const steps = columns
  .flatMap((x) => {
    const top = 100 - (Math.floor(rise(x) / cell) * cell * 100) / chart;
    return [`${x * 100}% ${top}%`, `${(x + 1 / 80) * 100}% ${top}%`];
  })
  .join(",");
const line = [...columns, 1].map((x) => `${x * 100},${chart - rise(x) - 5}`).join(" ");

export function Plans() {
  return (
    <section className="plans" id="harga" aria-labelledby="harga-title">
      <div className="rail plans-head">
        <div>
          <span className="tag">Paket</span>
          <h2 id="harga-title">Satu sekolah, satu paket lengkap.</h2>
        </div>
        <div>
          <p>Jadwal, kelas resmi, pemantauan guru, dan supervisi dalam satu dashboard. Paket mengikuti jumlah sekolah yang dikelola.</p>
          <dl>
            {terms.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="plans-box">
        <div className="plans-chart" aria-hidden>
          <code>Cakupan kelola →</code>
          <code>1 sekolah</code>
          <code>2+ sekolah</code>
          <div style={{ clipPath: `polygon(${steps},100% 100%,0 100%)` }} />
          <svg viewBox={`0 0 100 ${chart}`} preserveAspectRatio="none">
            <polyline points={line} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <div className="tiers">
          {tiers.map(({ name, note, about, price, unit, button, href, includes }, index) => (
            <article key={name} data-main={index === 1 || undefined}>
              <div className="tier-name">
                <h3>{name}</h3>
                <code>{note}</code>
              </div>
              <p>{about}</p>
              <div className="tier-body">
                <div>
                  <strong>{price}</strong>
                  <code>{unit}</code>
                  <DotButton href={href} plain={index !== 1}>
                    {button}
                  </DotButton>
                </div>
                <ul>
                  {includes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </div>
      <p className="rail plans-foot">
        <code>Jadwal · Kelas · Supervisi · Laporan</code>
        <code>ImajiLearn Sekolah</code>
      </p>
    </section>
  );
}
