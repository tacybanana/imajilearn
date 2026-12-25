"use client";

import { DotsThreeIcon, SparkleIcon } from "@phosphor-icons/react";
import { useState } from "react";

/** Sample figures that look the same on the server and in the browser. */
const sample = (length: number, seed: number, low: number, high: number) =>
  Array.from({ length }, (_, i) => Math.round(low + (high - low) * Math.abs(Math.sin((i + 1) * seed) * Math.cos(i * 0.7 + seed))));

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function Periods({ names, value, onPick }: { names: string[]; value: number; onPick: (index: number) => void }) {
  return (
    <div className="periods" role="group" aria-label="Rentang waktu">
      {names.map((name, index) => (
        <button key={name} type="button" aria-pressed={index === value} onClick={() => onPick(index)}>
          {name}
        </button>
      ))}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="panel">
      <div className="panel-title">
        <strong>{title}</strong>
        <span className="panel-more" aria-hidden>
          <DotsThreeIcon size={16} weight="bold" />
        </span>
      </div>
      <div className="panel-body">{children}</div>
    </div>
  );
}

const readyPeriods = [
  { name: "7 hari", labels: ["30 Nov", "2 Des", "4 Des", "6 Des"], unit: "Hari ke-", toolkit: sample(7, 1.7, 14, 30), journal: sample(7, 2.3, 2, 8) },
  { name: "30 hari", labels: ["8 Nov", "22 Nov", "29 Nov", "6 Des"], unit: "Hari ke-", toolkit: sample(30, 1.3, 12, 38), journal: sample(30, 2.1, 2, 9) },
  { name: "1 tahun", labels: ["Jan", "Apr", "Agu", "Des"], unit: "Bulan ke-", toolkit: sample(12, 1.9, 16, 38), journal: sample(12, 2.7, 3, 10) },
];

export function ReadyChart() {
  const [period, setPeriod] = useState(1);
  const [day, setDay] = useState<number>();
  const { labels, unit, toolkit, journal } = readyPeriods[period]!;
  const shown = day ?? toolkit.length - 1;
  return (
    <Panel title="Perangkat ajar & kelas">
      <p className="figure">
        Perangkat ajar siap <strong>{sum(toolkit)}</strong>
      </p>
      <Periods names={readyPeriods.map(({ name }) => name)} value={period} onPick={setPeriod} />
      <p className="legend">
        <span>
          <i data-tone="journal" /> Jurnal mengajar
        </span>
        <span>
          <i data-tone="toolkit" /> Modul, LKPD & ujian
        </span>
      </p>
      <div className="cells">
        <div className="cells-scale" aria-hidden>
          {[50, 40, 30, 20, 10, 0].map((value) => (
            <span key={value}>{value}</span>
          ))}
        </div>
        <div className="cells-plot" onPointerLeave={() => setDay(undefined)}>
          {toolkit.map((value, index) => (
            <span
              key={index}
              data-active={index === day || undefined}
              onPointerEnter={() => setDay(index)}
              style={{ "--toolkit": `${value * 2}%`, "--total": `${(value + journal[index]!) * 2}%` } as React.CSSProperties}
            />
          ))}
          <p className="cells-tip" data-left={shown < toolkit.length / 2 || undefined}>
            <span>
              {unit}
              {shown + 1}
            </span>
            <span>
              <i data-tone="journal" /> Jurnal mengajar <b>{journal[shown]}</b>
            </span>
            <span>
              <i data-tone="toolkit" /> Modul, LKPD & ujian <b>{toolkit[shown]}</b>
            </span>
          </p>
        </div>
        <div className="cells-dates" aria-hidden>
          {labels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>
    </Panel>
  );
}

const donePeriods = [
  { name: "7 hari", labels: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"], length: 28, note: "Penyelesaian tertinggi pekan ini terjadi pada hari Rabu." },
  { name: "4 pekan", labels: ["Pekan 1", "Pekan 2", "Pekan 3", "Pekan 4"], length: 28, note: "Pekan kedua memuat presensi terbanyak." },
  { name: "1 tahun", labels: ["Jan", "Mar", "Mei", "Jul", "Sep", "Nov"], length: 24, note: "Berkas menumpuk pada akhir semester." },
].map((period, index) => ({ ...period, attendance: sample(period.length, 1.1 + index, 3, 17), files: sample(period.length, 2.4 + index, 1, 11) }));

export function DoneChart() {
  const [index, setIndex] = useState(0);
  const { labels, note, attendance, files } = donePeriods[index]!;
  return (
    <Panel title="Catatan selesai">
      <Periods names={donePeriods.map(({ name }) => name)} value={index} onPick={setIndex} />
      <div className="totals">
        <p>
          <span>
            <i data-tone="attendance" /> Presensi & supervisi
          </span>
          <strong>{sum(attendance)}</strong>
        </p>
        <p>
          <span>
            <i data-tone="files" /> Berkas & laporan
          </span>
          <strong>{sum(files)}</strong>
        </p>
      </div>
      <div>
        <div className="bars" key={index} aria-hidden>
          {attendance.map((value, bar) => (
            <span key={bar} style={{ "--low": `${value * 3.5}%`, "--high": `${files[bar]! * 3.5}%`, "--order": bar } as React.CSSProperties} />
          ))}
        </div>
        <div className="bars-days" aria-hidden>
          {labels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <p className="insight">
          <strong>
            <SparkleIcon size={14} weight="fill" aria-hidden /> Ringkasan:
          </strong>
          {note}
        </p>
      </div>
    </Panel>
  );
}
