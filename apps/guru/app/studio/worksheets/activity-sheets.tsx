"use client";

import { useI18n } from "@imajilearn/ui";
import { ImageIcon, TriangleAlertIcon } from "lucide-react";
import Image from "next/image";
import { Fragment, useState, type ReactNode } from "react";
import { Bank } from "./crossword-sheet";
import { KeySheet, Sheets, StudentSheet, useKeyTexts, type SheetView } from "./sheet";
import { letter, shuffled, typeNames, type Section, type Worksheet } from "./worksheet";

export const pictureUrl = ({ id, version }: Worksheet) => `/api/v1/worksheets/${id}/picture?v=${version}`;

export function Warning({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="lkpd-warning-banner lkpd-no-print" role="status">
      <strong>
        <TriangleAlertIcon size={16} aria-hidden /> {title}
      </strong>
      <span>{children}</span>
    </div>
  );
}

/** The sheets that are filled in with a pencil only: matching, labeling and observation. */
export function ActivitySheet(view: SheetView) {
  const { t } = useI18n();
  const { worksheet } = view;
  const { type, matching, labeling, observation, notes, picture } = worksheet.body;
  const name = t(`studio.worksheetTypes.${type}`);
  return (
    <Sheets
      {...view}
      {...useKeyTexts()}
      note={t("studio.activityKeyPrintNote")}
      warning={labeling && picture === "failed" && <Warning title={t("studio.diagramUnavailable")}>{t("studio.diagramGenerationFailed")}</Warning>}
      student={
        <StudentSheet worksheet={worksheet} label={t("studio.studentSheetType", { type: name })} kind={typeNames[type]}>
          {matching && <Pairs {...matching} />}
          {labeling && <Labels {...labeling} worksheet={worksheet} />}
          {observation && <Observation {...observation} />}
        </StudentSheet>
      }
      teacher={
        <KeySheet worksheet={worksheet} label={t("studio.answerKeyAndGuideType", { type: name })} kicker={`Kunci Jawaban & Panduan Guru · ${typeNames[type]}`}>
          {matching && <PairsKey {...matching} />}
          {labeling && <LabelsKey {...labeling} />}
          {observation && <ObservationKey {...observation} />}
          {notes.trim() && (
            <section className="lkpd-activity-notes">
              <h4>Catatan Guru</h4>
              <p>{notes}</p>
            </section>
          )}
        </KeySheet>
      }
    />
  );
}

function Pairs({ pairs }: Section<"matching">) {
  const { t } = useI18n();
  const right = shuffled(pairs);
  return (
    <div className="lkpd-matching-board" role="region" aria-label={t("studio.matchingColumns")}>
      <div className="lkpd-matching-col-head">Kolom Kiri</div>
      <div className="lkpd-matching-gap-head" aria-hidden />
      <div className="lkpd-matching-col-head">Kolom Kanan</div>
      {pairs.map((pair, i) => (
        <Fragment key={pair.id}>
          <div className="lkpd-matching-card is-left">
            <span className="lkpd-matching-badge">{i + 1}</span>
            <span className="lkpd-matching-text">{pair.left}</span>
            <span className="lkpd-matching-answer-slot" role="img" aria-label={t("studio.matchingAnswerBox", { count: i + 1 })} />
            <span className="lkpd-matching-dot is-right" aria-hidden />
          </div>
          <div className="lkpd-matching-bridge" aria-hidden>
            <span className="lkpd-matching-guide-line" />
          </div>
          <div className="lkpd-matching-card is-right">
            <span className="lkpd-matching-dot is-left" aria-hidden />
            <span className="lkpd-matching-badge is-letter">{letter(i)}</span>
            <span className="lkpd-matching-text">{right[i]!.right}</span>
          </div>
        </Fragment>
      ))}
    </div>
  );
}

function KeyTable({ heads, rows }: { heads: string[]; rows: ReactNode[][] }) {
  return (
    <table className="lkpd-key-table">
      <thead>
        <tr>
          {heads.map((head, i) => (
            <th key={i}>{head}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells, row) => (
          <tr key={row}>
            {cells.map((cell, i) => (
              <td key={i} className={heads[i] === "No." || heads[i] === "Huruf" ? "is-center" : undefined}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PairsKey({ pairs }: Section<"matching">) {
  const right = shuffled(pairs);
  return (
    <section className="lkpd-activity-key-section">
      <h4>Kunci Jawaban Menjodohkan</h4>
      <KeyTable
        heads={["No.", "Kolom Kiri", "Huruf", "Pasangan Tepat"]}
        rows={pairs.map((pair, i) => [<strong key="n">{i + 1}</strong>, pair.left, <strong key="l">{letter(right.indexOf(pair))}</strong>, pair.right])}
      />
    </section>
  );
}

function Labels({ title, caption, labels, worksheet }: Section<"labeling"> & { worksheet: Worksheet }) {
  const { t } = useI18n();
  const url = pictureUrl(worksheet);
  const [broken, setBroken] = useState("");
  return (
    <>
      <section className="lkpd-labeling-diagram" aria-label={t("studio.labelingDiagram")}>
        {title && <h3 className="lkpd-labeling-title">{title}</h3>}
        {worksheet.body.picture === "ready" && broken !== url ? (
          <div className="lkpd-labeling-img-frame">
            <Image src={url} alt={title || "Gambar untuk dilabeli"} width={640} height={360} unoptimized className="lkpd-labeling-img" onError={() => setBroken(url)} />
          </div>
        ) : (
          <div className="lkpd-labeling-fallback">
            <ImageIcon size={28} aria-hidden />
            <strong>{title || "Kotak Gambar / Sketsa Diagram"}</strong>
            <span>Tempelkan atau gambar diagram di kotak ini, lalu beri tanda nomor 1–{labels.length} sesuai daftar label di bawah.</span>
          </div>
        )}
        {caption && <p className="lkpd-labeling-caption">{caption}</p>}
      </section>
      {worksheet.body.wordBank && <Bank title="Bank Label:" label={t("studio.labelBank")} words={shuffled(labels).map(({ answer }) => answer)} />}
      <section className="lkpd-labeling-items" aria-label={t("studio.numberedLabels")}>
        {labels.map(({ id, clue }, i) => (
          <div key={id} className="lkpd-labeling-item-row">
            <span className="lkpd-matching-badge">{i + 1}</span>
            <div className="lkpd-labeling-item-copy">
              <span className="lkpd-labeling-clue">{clue || `Nama bagian nomor ${i + 1}`}</span>
              <div className="lkpd-labeling-answer-box" role="img" aria-label={t("studio.numberedAnswerBox", { count: i + 1 })} />
            </div>
          </div>
        ))}
      </section>
    </>
  );
}

function LabelsKey({ labels }: Section<"labeling">) {
  return (
    <section className="lkpd-activity-key-section">
      <h4>Kunci Jawaban Label Gambar</h4>
      <KeyTable
        heads={["No.", "Petunjuk / Keterangan", "Jawaban Label"]}
        rows={labels.map(({ clue, answer }, i) => [<strong key="n">{i + 1}</strong>, clue || `Bagian nomor ${i + 1}`, <strong key="a">{answer}</strong>])}
      />
    </section>
  );
}

function Observation({ objective, supplies, steps, columns, rows, questions }: Section<"observation">) {
  return (
    <>
      {objective && (
        <section className="lkpd-obs-objective">
          <strong>Tujuan Pengamatan:</strong>
          <p>{objective}</p>
        </section>
      )}
      <div className="lkpd-obs-prep">
        {supplies.length > 0 && (
          <section className="lkpd-obs-block">
            <h3>Alat dan Bahan</h3>
            <ul>
              {supplies.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        )}
        <section className="lkpd-obs-block">
          <h3>Langkah Kegiatan</h3>
          <ol>
            {steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </section>
      </div>
      <section className="lkpd-obs-table-section">
        <h3>Tabel Hasil Pengamatan</h3>
        <div className="lkpd-obs-table-scroll">
          <table className="lkpd-obs-table">
            <thead>
              <tr>
                {columns.map((column, i) => (
                  <th key={i}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rows }, (_, row) => (
                <tr key={row}>
                  {columns.map((_, i) => (
                    <td key={i}>&nbsp;</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="lkpd-obs-questions">
        <h3>Pertanyaan Refleksi</h3>
        <ol className="lkpd-obs-question-list">
          {questions.map(({ id, prompt }) => (
            <li key={id} className="lkpd-obs-question-item">
              <p className="lkpd-obs-prompt">{prompt}</p>
              <div className="lkpd-answer-lines" aria-hidden>
                <span />
                <span />
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

function ObservationKey({ columns, examples, questions }: Section<"observation">) {
  return (
    <>
      <section className="lkpd-activity-key-section">
        <h4>Contoh Isian Tabel Pengamatan</h4>
        {examples.length ? (
          <div className="lkpd-obs-table-scroll">
            <KeyTable heads={columns} rows={examples.map((row) => columns.map((_, i) => row[i] || "—"))} />
          </div>
        ) : (
          <p className="lkpd-clue-len">Belum ada contoh isian tabel.</p>
        )}
      </section>
      <section className="lkpd-activity-key-section">
        <h4>Kunci Jawaban Pertanyaan Refleksi</h4>
        <ol className="lkpd-obs-key-list">
          {questions.map(({ id, prompt, answer }) => (
            <li key={id}>
              <p className="lkpd-obs-prompt">{prompt}</p>
              <p className="lkpd-obs-key-answer">
                <strong>Kunci:</strong> {answer || "(Belum diisi)"}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
