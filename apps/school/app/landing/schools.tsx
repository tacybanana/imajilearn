"use client";

import {
  BookOpenIcon,
  BuildingsIcon,
  CheckCircleIcon,
  CheckIcon,
  CompassIcon,
  FlowerLotusIcon,
  GraduationCapIcon,
  LeafIcon,
  LighthouseIcon,
  MountainsIcon,
  PlantIcon,
  SailboatIcon,
  ShieldStarIcon,
  SunIcon,
  TreeIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

const icons = [
  FlowerLotusIcon,
  PlantIcon,
  MountainsIcon,
  LeafIcon,
  SailboatIcon,
  SunIcon,
  CompassIcon,
  LighthouseIcon,
  ShieldStarIcon,
  TreeIcon,
  BookOpenIcon,
  GraduationCapIcon,
  BuildingsIcon,
];
const levels = ["TK", "SD", "MI", "SMP", "MTs", "SMA", "SMK", "MA"];
const uses = [
  { text: "menerbitkan jadwal semester dan mencatat presensi dari kartu siswa.", modules: ["Jadwal Resmi", "Presensi QR & kartu"] },
  { text: "menyimpan daftar siswa, nilai, dan jurnal di kelas yang ditugaskan.", modules: ["Kelas Resmi", "Jurnal mengajar"] },
  { text: "meninjau modul ajar yang diajukan guru, lalu membagikan catatannya.", modules: ["Supervisi", "Pustaka Bersama"] },
  { text: "mengunci laporan semester dan mengunduh arsip kelas.", modules: ["Laporan terkunci", "Ekspor XLSX & JSON"] },
];

const count = 24;
const columns = count / 3;
const school = (index: number) => ({
  Icon: icons[(index * 5) % icons.length]!,
  name: `${levels[index % levels.length]} Contoh ${String(index + 1).padStart(2, "0")}`,
  use: uses[index % uses.length]!,
});

/** Sample schools take turns. Picking one moves the card there. */
export function Schools() {
  const [current, setCurrent] = useState(9);
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set([1, 9]));
  const pick = (index: number) => {
    setCurrent(index);
    setSeen((before) => (before.size > 11 ? new Set([index]) : new Set(before).add(index)));
  };
  const { Icon, name, use } = school(current);

  const tile = (index: number, copy = false) => {
    const { Icon: Mark, name: label } = school(index);
    const inside = (
      <>
        <Mark size={28} weight="fill" aria-hidden />
        {seen.has(index) && <CheckCircleIcon className="tile-check" size={14} weight="fill" aria-hidden />}
      </>
    );
    return copy ? (
      <span key={`copy-${index}`} className="tile" aria-hidden>
        {inside}
      </span>
    ) : (
      <button key={index} type="button" className="tile" aria-pressed={index === current} aria-label={label} data-seen={seen.has(index) || undefined} onClick={() => pick(index)}>
        {inside}
      </button>
    );
  };

  return (
    <div className="schools" onAnimationIteration={(event) => event.animationName === "schools-turn" && pick((current + 7) % count)}>
      <p className="schools-count">
        <i /> <b>{seen.size}</b> dari {count} sekolah aktif · Data contoh
      </p>
      <div className="schools-grid">
        {[0, 1, 2].map((row) => (
          <div key={row}>
            {tile(row * columns + columns - 1, true)}
            {Array.from({ length: columns }, (_, column) => tile(row * columns + column))}
            {tile(row * columns, true)}
          </div>
        ))}
        <div className="school-card" key={current}>
          <p>
            <span className="school-mark">
              <Icon size={21} weight="fill" aria-hidden />
            </span>
            <span>
              <strong>{name}</strong>
              Sekolah contoh
            </span>
          </p>
          <div>
            <p>
              <strong>ImajiLearn Sekolah</strong> membantu {use.text}
            </p>
            <ul>
              {use.modules.map((module) => (
                <li key={module}>
                  <CheckIcon size={13} aria-hidden /> {module}
                </li>
              ))}
            </ul>
            <p className="school-active">
              <CheckCircleIcon size={13} weight="fill" aria-hidden /> {name} sudah aktif
            </p>
          </div>
        </div>
      </div>
      <p className="schools-line">
        <strong>{name}</strong> · ImajiLearn Sekolah membantu {use.text}
      </p>
    </div>
  );
}
