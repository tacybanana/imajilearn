"use client";

import { dayText, useAccount, useI18n } from "@imajilearn/ui";
import { ArrowLeftIcon, PrinterIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useToday } from "../classwork/shell";
import type { Semester } from "../classwork/term";

type BarProps = { back: string; backLabel: string; ready: boolean; children?: ReactNode };

/** The bar above the pages. It is not printed itself. */
export function PrintBar({ back, backLabel, ready, children }: BarProps) {
  const { t } = useI18n();
  return (
    <div className="print-bar no-print">
      <div className="print-controls">
        <Link className="btn" href={back}>
          <ArrowLeftIcon size={16} aria-hidden />
          {backLabel}
        </Link>
        {children}
      </div>
      <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => window.print()}>
        <PrinterIcon size={17} aria-hidden />
        {t("print.printSaveAsPdf")}
      </button>
    </div>
  );
}

export function PaperSemesters() {
  const { t } = useI18n();
  return (
    <>
      <option value="1">{t("print.semester1")}</option>
      <option value="2">{t("print.semester2")}</option>
    </>
  );
}

export function useTermText() {
  const { t } = useI18n();
  return (year: number, semester: Semester) => `${year}/${year + 1} ${t("print.dotSemester")} ${t(semester === 1 ? "print.1Odd" : "print.2Even")}`;
}

type PaperProps = { title: string; facts: [label: string, value: ReactNode][]; landscape?: boolean; signer: string; children: ReactNode };

/** One sheet of A4: the school on top, what it is about, and room for two signatures. */
export function Paper({ title, facts, landscape, signer, children }: PaperProps) {
  const { t, lang } = useI18n();
  const { me } = useAccount();
  const today = useToday();
  return (
    <article className={landscape ? "paper is-landscape" : "paper is-portrait"}>
      <header className="paper-head">
        <h1>{me.school.trim() || t("print.primarySchool")}</h1>
        <p>{title}</p>
      </header>
      <div className="paper-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <strong>{label}</strong>
            <span>: {value}</span>
          </div>
        ))}
      </div>
      {children}
      <div className="signatures">
        <div>
          <div>{t("print.acknowledgedBy")}</div>
          <div>{signer}</div>
          <div className="signature-space" />
          <div className="signature-name">(........................................)</div>
        </div>
        <div>
          <div>{dayText(today, lang)}</div>
          <div>{t("print.classSubjectTeacher")}</div>
          <div className="signature-space" />
          <div className="signature-name">{me.name}</div>
        </div>
      </div>
    </article>
  );
}
