"use client";

import { useI18n, useLoad } from "@imajilearn/ui";
import { ArrowLeftIcon, PrinterIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Problem } from "../../classwork/shell";
import { Skeleton } from "../../skeleton";
import { dimensionNames, phaseOf, type Content, type Plan } from "./plan";
import { loadPlan } from "./plan-studio";
import "./plans.css";

export function PlanPrint() {
  const { t } = useI18n();
  const id = useSearchParams().get("id") ?? "";
  const { data, error, loading, reload } = useLoad(id, async () => (id ? loadPlan(id) : undefined));
  const content = data?.body.content;
  return (
    <main id="main" className="lp-print-root">
      <div className="lp-print-toolbar lp-print-no-print">
        <Link href={id ? `/modul-ajar?hasil=${id}` : "/modul-ajar"}>
          <ArrowLeftIcon size={18} aria-hidden />
          {t("studio.lessonPlan")}
        </Link>
        <button type="button" disabled={!content} onClick={() => window.print()}>
          <PrinterIcon size={18} aria-hidden />
          {t("studio.printA4")}
        </button>
      </div>
      {loading ? (
        <Skeleton kind="schedule-page" label={t("studio.loadingLesson")} />
      ) : error ? (
        <Problem error={error} retry={reload} />
      ) : data && content ? (
        <Sheet plan={data} content={content} />
      ) : (
        <p className="lp-print-toolbar lp-print-no-print" role="alert">
          {t(id ? "studio.lessonPrintNoContent" : "studio.chooseLessonToPrint")}
        </p>
      )}
    </main>
  );
}

const blank = "…………………";

/** The printed document is always Indonesian. */
function Sheet({ plan, content }: { plan: Plan; content: Content }) {
  const { grade, subject, title, body } = plan;
  const { school, teacher, semester, year, periods, minutes, meetings, attachments } = body;
  return (
    <article className="lp-sheet" lang="id">
      <header className="lp-kop">
        <h1>Modul Ajar Kurikulum Merdeka</h1>
        {school && <p>{school}</p>}
      </header>
      <table className="lp-identity">
        <tbody>
          <Row label="Nama guru">{teacher || blank}</Row>
          <Row label="Mata pelajaran">{subject || blank}</Row>
          <Row label="Topik">{content.topic || title}</Row>
          <Row label="Kelas / Fase">
            {grade} / {phaseOf(grade)}
          </Row>
          <Row label="Semester / Tahun ajaran">
            {semester} / {year}
          </Row>
          <Row label="Alokasi waktu">
            {periods} JP × {minutes} menit = {periods * minutes} menit
          </Row>
          <Row label="Jumlah pertemuan">{meetings}</Row>
        </tbody>
      </table>
      <h2>Capaian Pembelajaran</h2>
      <p>{content.outcome}</p>
      <h2>Tujuan Pembelajaran</h2>
      <Numbered items={content.objectives} />
      <h2>Dimensi Profil Lulusan</h2>
      <ul>
        {content.dimensions.map((code) => (
          <li key={code}>{dimensionNames[code] ?? code}</li>
        ))}
      </ul>
      <h2>Pertanyaan Pemantik</h2>
      <Numbered items={content.questions} />
      <h2>Langkah Pembelajaran</h2>
      <table className="lp-steps">
        <tbody>
          {(
            [
              ["Pendahuluan", content.opening],
              ["Inti: Bimbingan", content.support],
              ["Inti: Reguler", content.regular],
              ["Inti: Pengayaan", content.enrichment],
              ["Penutup", content.closing],
            ] as const
          ).map(([label, steps]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>
                <Numbered items={steps} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Rencana Asesmen</h2>
      <Assessment label="Formatif" text={content.formative} />
      <Assessment label="Sumatif" text={content.summative} />
      <Assessment label="Rubrik" text={content.rubric} />
      {content.reflection && (
        <>
          <h2>Refleksi</h2>
          <p>{content.reflection}</p>
        </>
      )}
      {content.notes && (
        <>
          <h2>Catatan Guru</h2>
          <p>{content.notes}</p>
        </>
      )}
      {attachments.length > 0 && (
        <>
          <h2>Lampiran</h2>
          <ul>
            {attachments.map(({ kind, id, title }) => (
              <li key={id}>
                {kind === "worksheet" ? "LKPD" : "Ujian"}: {title}
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="lp-signatures">
        <div>
          <p>Mengetahui,</p>
          <p>Kepala Sekolah</p>
          <strong>{blank.repeat(2)}</strong>
        </div>
        <div>
          <p>&nbsp;</p>
          <p>Guru Mata Pelajaran</p>
          <strong>{teacher || blank.repeat(2)}</strong>
        </div>
      </div>
    </article>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      <td>: {children}</td>
    </tr>
  );
}

function Numbered({ items }: { items: string[] }) {
  return (
    <ol>
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ol>
  );
}

function Assessment({ label, text }: { label: string; text: string }) {
  if (!text) return null;
  return (
    <p>
      <strong>{label}:</strong> {text}
    </p>
  );
}
