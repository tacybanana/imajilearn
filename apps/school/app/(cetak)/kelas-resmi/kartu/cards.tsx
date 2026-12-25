"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Confirm, ErrorNotice, useAction } from "@imajilearn/ui";
import { QrCode } from "@imajilearn/ui/official";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

type Card = Schemas["AttendanceCard"];

export function Cards() {
  const id = useSearchParams().get("kelas") ?? "";
  const [result, setResult] = useState<{ className: string; cards: Card[] }>();
  const [sheet, setSheet] = useState("card");
  const [replacing, setReplacing] = useState<Card>();
  const { run, busy, error } = useAction();
  const prepare = async (replaceStudentId?: string) =>
    setResult(await call(api.POST("/api/v1/school/classes/{id}/cards", { params: { path: { id } }, body: { replaceStudentId } })));
  return (
    <main className="sheet stack">
      <header className="row no-print">
        <Link href={`/kelas-resmi?kelas=${id}`}>Kembali ke Kelas Resmi</Link>
        {!result && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => prepare())}>
            Siapkan kartu
          </button>
        )}
      </header>
      <h1>
        {sheet === "card" ? "Kartu presensi" : "Kode pribadi presensi"}
        {result && ` · ${result.className}`}
      </h1>
      <ErrorNotice error={error} />
      {result?.cards.length === 0 && <p>Belum ada siswa aktif.</p>}
      {result && result.cards.length > 0 && (
        <>
          <div className="row no-print">
            <label htmlFor="sheet">Lembar cetak</label>
            <select id="sheet" className="input" value={sheet} onChange={(event) => setSheet(event.target.value)}>
              <option value="card">Kartu pindai siswa</option>
              <option value="pass">Kode pribadi untuk QR sesi</option>
            </select>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              Cetak
            </button>
          </div>
          {sheet === "pass" && <p className="no-print">Bagikan kode pribadi ke tiap siswa secara terpisah.</p>}
          <ul>
            {result.cards.map((card) => (
              <li key={card.studentId} className="card">
                <strong>{card.name}</strong>
                <span>
                  {result.className} · No. absen {card.rollNumber}
                </span>
                {sheet === "card" && <QrCode value={`ILK:${card.card}`} label={`Kartu presensi ${card.name}`} />}
                <code>{sheet === "card" ? card.card : card.pass}</code>
                <button type="button" className="btn btn-small no-print" aria-label={`Ganti kode ${card.name}`} onClick={() => setReplacing(card)}>
                  Ganti kode
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {replacing && (
        <Confirm
          title={`Ganti kode ${replacing.name}?`}
          body="Kartu dan kode pribadi sebelumnya berhenti berlaku. Cetak kembali keduanya."
          action="Ganti kode"
          onClose={() => setReplacing(undefined)}
          onConfirm={() => prepare(replacing.studentId)}
        />
      )}
    </main>
  );
}
