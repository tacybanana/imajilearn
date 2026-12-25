"use client";

import { BookOpenTextIcon, MusicNotesIcon, PresentationIcon, SlidersHorizontalIcon } from "@phosphor-icons/react";
import { useRef, useState, type KeyboardEvent } from "react";

const media = [
  { id: "bacaan", label: "Bacaan", icon: BookOpenTextIcon },
  { id: "slide", label: "Slide", icon: PresentationIcon },
  { id: "lagu", label: "Lagu", icon: MusicNotesIcon },
  { id: "visual", label: "Visual interaktif", icon: SlidersHorizontalIcon },
] as const;

type MediaId = (typeof media)[number]["id"];

function WaterScene({ heat }: { heat: number }) {
  const drops = Math.round(heat / 20);
  return (
    <svg viewBox="0 0 360 200" aria-hidden>
      <rect width="360" height="200" rx="16" fill="#e4f0ee" />
      <circle cx="306" cy="48" r={18 + heat / 12} fill="#f4ce70" />
      <path d="M0 150q45-14 90 0t90 0 90 0 90 0v34a16 16 0 0 1-16 16H16a16 16 0 0 1-16-16Z" fill="#6da798" />
      <g fill="#fff" opacity={0.35 + heat / 160}>
        <ellipse cx="112" cy="52" rx={26 + heat / 4} ry={13 + heat / 9} />
        <ellipse cx="150" cy="44" rx={22 + heat / 5} ry={14 + heat / 8} />
      </g>
      <g stroke="#243e43" strokeWidth="3" strokeLinecap="round">
        {Array.from({ length: drops }, (_, i) => (
          <path key={i} d={`M${70 + i * 44} 132q-7-8 0-16t0-16`} fill="none" />
        ))}
      </g>
    </svg>
  );
}

function Panel({ id }: { id: MediaId }) {
  const [heat, setHeat] = useState(60);
  if (id === "bacaan") {
    return (
      <div className="sample-reading">
        <WaterScene heat={40} />
        <div>
          <h3>Perjalanan Tetes</h3>
          <p>Tetes tinggal di sebuah kolam kecil. Saat matahari terik, tubuhnya terasa ringan, lalu ia naik perlahan menjadi uap.</p>
        </div>
      </div>
    );
  }
  if (id === "slide") {
    return (
      <div className="sample-slide">
        <h3>Ke mana air di jemuran pergi?</h3>
        <ol>
          <li>Penguapan</li>
          <li>Pembentukan awan</li>
          <li>Hujan</li>
        </ol>
      </div>
    );
  }
  if (id === "lagu") {
    return (
      <div className="sample-song">
        <h3>Naik, Turun, Mengalir</h3>
        <p>
          Matahari menyapa air di kali
          <br />
          Uapnya naik, naik tinggi sekali
          <br />
          Jadi awan putih, lalu abu-abu
          <br />
          Turunlah hujan membasahi kebunku
        </p>
      </div>
    );
  }
  return (
    <div className="sample-visual">
      <WaterScene heat={heat} />
      <label>
        Panas matahari
        <input type="range" min={0} max={100} value={heat} onChange={(event) => setHeat(Number(event.target.value))} />
      </label>
    </div>
  );
}

export function MediaShowcase() {
  const [active, setActive] = useState<MediaId>("visual");
  const list = useRef<HTMLDivElement>(null);
  const move = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const index = (media.findIndex((m) => m.id === active) + step + media.length) % media.length;
    setActive(media[index]!.id);
    list.current?.querySelectorAll<HTMLButtonElement>("button")[index]?.focus();
  };
  return (
    <div className="showcase">
      <div className="showcase-tabs" role="tablist" aria-label="Contoh media" ref={list} onKeyDown={move}>
        {media.map(({ id, label, icon: MediaIcon }) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls="panel-media" aria-selected={id === active} tabIndex={id === active ? 0 : -1} onClick={() => setActive(id)}>
            <MediaIcon size={22} weight={id === active ? "fill" : "regular"} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <div className="showcase-panel" role="tabpanel" id="panel-media" aria-labelledby={`tab-${active}`} key={active}>
        <Panel id={active} />
      </div>
    </div>
  );
}
