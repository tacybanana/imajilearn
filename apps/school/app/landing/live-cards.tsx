"use client";

import { useState } from "react";

const steps = [
  { title: "Modul Ajar & LKPD dibuat", detail: "Guru · Fisika kelas 11A" },
  { title: "Diajukan ke Sekolah", detail: "Guru · versi 1" },
  { title: "Supervisi Kepala Sekolah", detail: "Disetujui dengan catatan" },
  { title: "Laporan terkunci", detail: "Semester ganjil" },
];

const events = [
  "LKPD IPAS 4A diajukan",
  "Supervisi Kelas 8B dibagikan",
  "Laporan semester siap dikunci",
  "Presensi 5A tercatat",
  "Jadwal semester diterbitkan",
  "Jurnal kelas 2B diisi",
  "Modul Ajar TK B diajukan",
  "Arsip kelas 6A diunduh",
];

/** The highlight moves on when its CSS animation ends, so reduced motion stops it without extra code. */
export function DocumentFlow() {
  const [current, setCurrent] = useState(2);
  return (
    <div className="panel flow">
      <div className="panel-title">
        <strong>
          <i className="live-dot" /> Alur dokumen
        </strong>
        <code>Data contoh</code>
      </div>
      <ol className="panel-body">
        {steps.map(({ title, detail }, index) => (
          <li
            key={title}
            data-state={index < current ? "done" : index === current ? "now" : "next"}
            onAnimationEnd={index === current ? () => setCurrent((current + 1) % steps.length) : undefined}
          >
            <span>
              {title}
              <code>{detail}</code>
            </span>
            {index <= current && <small>{index < current ? "selesai" : "proses"}</small>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ActivityFeed() {
  const [first, setFirst] = useState(0);
  const clock = (row: number) => `07:${String(40 - (row % 40)).padStart(2, "0")}:12`;
  return (
    <div className="panel feed" onAnimationIteration={(event) => event.target === event.currentTarget && setFirst((value) => value + 1)}>
      <div className="panel-title">
        <strong>Aktivitas sekolah</strong>
        <span>Data contoh</span>
      </div>
      <ul className="panel-body">
        {[0, 1, 2, 3].map((row) => (
          <li key={first - row}>
            <code>{clock(row)}</code> {events[(first + events.length * 9 - row) % events.length]}
          </li>
        ))}
      </ul>
    </div>
  );
}
