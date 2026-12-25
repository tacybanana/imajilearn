"use client";

import { useI18n } from "@imajilearn/ui";
import { BookOpenCheckIcon, ScissorsIcon } from "lucide-react";
import Image from "next/image";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { pictureUrl, Warning } from "./activity-sheets";
import { layFoldable, page, type Box, type Layout } from "./foldable-layout";
import { Identity, KeySheet, placeOf, Sheets, type SheetView } from "./sheet";
import { templateNames, type Panel, type Section, type Template, type Worksheet } from "./worksheet";

const mm = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }): CSSProperties => ({
  left: `${x}mm`,
  top: `${y}mm`,
  width: `${width}mm`,
  height: `${height}mm`,
});

export function FoldableSheet(view: SheetView) {
  const { t } = useI18n();
  const { worksheet, projected } = view;
  const { body } = worksheet;
  const template = body.template as Template;
  const { panels, steps, questions, rubric } = body.foldable!;
  const layout = layFoldable(template, panels.length, body.picture === "ready");
  return (
    <Sheets
      {...view}
      className="lkpd-foldable-root"
      Icon={BookOpenCheckIcon}
      note={t("studio.foldableGuidePrintNote")}
      hide={t("studio.hideGuide")}
      show={t("studio.showGuideAndKey")}
      warning={body.picture === "failed" && <Warning title={t("studio.coverUnavailable")}>{t("studio.coverGenerationFailed")}</Warning>}
      student={<Paper worksheet={worksheet} template={template} layout={layout} panels={panels} projected={Boolean(projected)} />}
      teacher={
        <KeySheet
          worksheet={worksheet}
          label={t("studio.foldableGuideSheet")}
          kicker={`Panduan Guru & Kunci Isi · ${templateNames[template]}`}
          className="lkpd-foldable-guide-sheet"
        >
          <div className="lkpd-foldable-guide-grid">
            <section className="lkpd-foldable-guide-block">
              <h4>Langkah Gunting, Lipat &amp; Tempel</h4>
              <ol className="lkpd-foldable-guide-list">
                {steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </section>
            <section className="lkpd-foldable-guide-block">
              <h4>Catatan &amp; Pemantik Guru</h4>
              {body.notes && <p className="lkpd-foldable-guide-notes">{body.notes}</p>}
              <Bullets title="Pertanyaan Pemantik" items={questions} />
              <Bullets title="Rubrik Singkat" items={rubric} />
              {!body.notes && !questions.length && !rubric.length && <p className="lkpd-clue-len">Belum ada catatan guru.</p>}
            </section>
          </div>
          <section className="lkpd-foldable-keys">
            <h4>Kunci Isi per Panel</h4>
            <div className="lkpd-foldable-key-grid">
              {panels.map((panel, i) => (
                <PanelKey key={panel.id} panel={panel} number={i + 1} />
              ))}
            </div>
          </section>
        </KeySheet>
      }
    />
  );
}

function Bullets({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="lkpd-foldable-subblock">
      <strong>{title}</strong>
      <ul className="lkpd-foldable-guide-list is-bullet">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function PanelKey({ panel, number }: { panel: Section<"foldable">["panels"][number]; number: number }) {
  const { frontTitle, frontPrompt, insideTitle, insideText, answer } = panel;
  return (
    <div className="lkpd-foldable-key-card">
      <div className="lkpd-foldable-key-head">
        <span>Panel {number}</span>
        <strong>{frontTitle || `Panel ${number}`}</strong>
      </div>
      {frontPrompt && <p className="lkpd-foldable-key-prompt">Pemantik: {frontPrompt}</p>}
      {(insideTitle || insideText) && (
        <p className="lkpd-foldable-key-inside">
          {insideTitle && <strong>{insideTitle}: </strong>}
          {insideText}
        </p>
      )}
      <p className="lkpd-foldable-key-answer">
        <strong>Kunci isi:</strong> {answer || "(Belum diisi)"}
      </p>
    </div>
  );
}

type PaperProps = { worksheet: Worksheet; template: Template; layout: Layout; panels: Panel[]; projected: boolean };

/** The paper at its real size. On screen it shrinks to the width of its column. */
function Paper({ worksheet, template, layout, panels, projected }: PaperProps) {
  const { t } = useI18n();
  const outer = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLElement>(null);
  const url = pictureUrl(worksheet);
  const [broken, setBroken] = useState("");
  useLayoutEffect(() => {
    const [room, box, sheet] = [outer.current, frame.current, paper.current];
    if (!room || !box || !sheet || projected) return;
    const fit = () => {
      const scale = Math.min(1, room.clientWidth / sheet.offsetWidth) || 1;
      sheet.style.setProperty("--foldable-scale", String(scale));
      box.style.height = `${Math.ceil(sheet.offsetHeight * scale)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(room);
    return () => {
      observer.disconnect();
      sheet.style.removeProperty("--foldable-scale");
      box.style.removeProperty("height");
    };
  }, [projected]);
  return (
    <div ref={outer} className={`lkpd-foldable-scale-outer lkpd-student-sheet${projected ? " is-projector" : ""}`}>
      <div ref={frame} className="lkpd-foldable-scale-frame">
        <article ref={paper} className="lkpd-foldable-paper" aria-label={t("studio.foldableStudentSheet")}>
          <div className="lkpd-foldable-canvas" style={{ width: `${page.safeWidth}mm`, height: `${page.safeHeight}mm` }}>
            <header className="lkpd-foldable-header" style={mm(layout.header)}>
              <div className="lkpd-foldable-kicker">
                <span>LKPD · {templateNames[template]}</span>
                <span>{placeOf(worksheet)}</span>
              </div>
              <h2>{worksheet.title}</h2>
              <Identity className="lkpd-foldable-identity" />
              {worksheet.body.instruction && <p className="lkpd-foldable-instruction">{worksheet.body.instruction}</p>}
            </header>
            {layout.cover && (
              <div className="lkpd-foldable-box is-cover" style={mm(layout.cover)}>
                {broken === url ? (
                  <span className="lkpd-foldable-cover-fallback">Sampul</span>
                ) : (
                  <Image src={url} alt="Ilustrasi sampul LKPD" width={400} height={300} unoptimized className="lkpd-foldable-cover-img" onError={() => setBroken(url)} />
                )}
              </div>
            )}
            {layout.boxes.map((box, i) => (
              <PanelBox key={i} box={box} panel={panels[box.panel]!} />
            ))}
            <Marks layout={layout} />
          </div>
        </article>
      </div>
      {!projected && (
        <div className="lkpd-foldable-legend lkpd-no-print" aria-hidden>
          <span>
            <ScissorsIcon size={14} /> Garis putus-putus: gunting
          </span>
          <span className="lkpd-legend-fold">Garis titik-titik: lipat</span>
          <span className="lkpd-legend-glue">Arsiran: area lem</span>
        </div>
      )}
    </div>
  );
}

function PanelBox({ box, panel }: { box: Box; panel: Panel }) {
  const number = box.panel + 1;
  const inside = box.role === "inside";
  return (
    <div className={`lkpd-foldable-box is-${box.role}${box.height <= 18 ? " is-compact" : ""}`} style={mm(box)}>
      {inside ? (
        panel.insideTitle && <div className="lkpd-foldable-box-subtitle">{panel.insideTitle}</div>
      ) : (
        <>
          <div className="lkpd-foldable-box-head">
            <span className="lkpd-foldable-num">{number}</span>
            <strong>{panel.frontTitle || `Panel ${number}`}</strong>
          </div>
          {panel.frontPrompt && <p className="lkpd-foldable-box-prompt">{panel.frontPrompt}</p>}
        </>
      )}
      {box.role !== "front" && panel.insideText && <p className="lkpd-foldable-box-text">{panel.insideText}</p>}
    </div>
  );
}

/** Cut, fold and glue marks on top of the texts. */
function Marks({ layout }: { layout: Layout }) {
  const hatch = useId();
  return (
    <svg className="lkpd-foldable-overlay" viewBox={`0 0 ${page.safeWidth} ${page.safeHeight}`} preserveAspectRatio="none" aria-hidden focusable="false">
      <defs>
        <pattern id={hatch} width="2.8" height="2.8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="2.8" stroke="#475569" strokeWidth="0.4" />
        </pattern>
      </defs>
      {layout.glue.map((area, i) => (
        <g key={i}>
          <rect {...area} fill={`url(#${hatch})`} stroke="#111111" strokeWidth="0.45" />
          <text x={area.x + area.width / 2} y={area.y + area.height / 2} textAnchor="middle" dominantBaseline="central" className="lkpd-svg-glue-label">
            AREA LEM
          </text>
        </g>
      ))}
      {layout.folds.map(({ label, ...line }, i) => (
        <g key={i}>
          <line {...line} stroke="#111111" strokeWidth="0.45" strokeDasharray="0.9 1.3" strokeLinecap="round" />
          <text x={(line.x1 + line.x2) / 2} y={(line.y1 + line.y2) / 2} textAnchor="middle" dominantBaseline="central" className="lkpd-svg-fold-label">
            {label}
          </text>
        </g>
      ))}
      {layout.cuts.map((line, i) => (
        <line key={i} {...line} stroke="#111111" strokeWidth="0.5" strokeDasharray="2.4 1.6" />
      ))}
      {layout.scissors.map(({ x, y }, i) => (
        <g key={i} transform={`translate(${x}, ${y})`}>
          <rect x="-2.8" y="-1.9" width="5.6" height="3.8" rx="1.2" fill="#ffffff" />
          <g fill="none" stroke="#111111" strokeWidth="0.38" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="-1.35" cy="-0.85" r="0.65" />
            <circle cx="-1.35" cy="0.85" r="0.65" />
            <path d="M-0.7 -0.55 L2.2 0.85 M-0.7 0.55 L2.2 -0.85" />
          </g>
        </g>
      ))}
    </svg>
  );
}
