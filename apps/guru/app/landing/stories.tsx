"use client";

import { useI18n } from "@imajilearn/ui";
import {
  AudioLinesIcon,
  BoxIcon,
  CalendarDaysIcon,
  CheckIcon,
  CircleHelpIcon,
  ClipboardCheckIcon,
  DicesIcon,
  FolderIcon,
  ImageIcon,
  MicVocalIcon,
  NotebookPenIcon,
  PresentationIcon,
  StarIcon,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { CharacterStage } from "./characters";
import { AttendancePhone, FolderPhone, JournalPhone, MediaPhone, NotesPhone, PickerPhone, PinPhone, SchedulePhone } from "./phones";

/** Share of the final grade in percent. These match the defaults of a new gradebook. */
const weights = { TUGAS_LKPD: 30, SUMATIF_LM: 40, PTS: 15, PAS: 15 };
type Kind = keyof typeof weights;
const kinds = Object.keys(weights) as Kind[];

function GradeWindow() {
  const { t } = useI18n();
  const [scores, setScores] = useState({ TUGAS_LKPD: 84, SUMATIF_LM: 78, PTS: 70, PAS: 82 });
  const final = Math.round(kinds.reduce((sum, kind) => sum + scores[kind] * weights[kind], 0) / 100);
  const status = final < 75 ? "PERLU_REMEDIAL" : final < 90 ? "TUNTAS" : "PENGAYAAN";
  return (
    <div className="grade-window">
      <div className="grade-head">
        <div>
          <strong>Ayu</strong>
          <span>{t("landing.sampleData")}</span>
        </div>
        <output data-status={status}>
          <b>{final}</b>
          {t(`grade.${status}`)}
        </output>
      </div>
      {kinds.map((kind) => (
        <label key={kind}>
          <span>
            {t(`landing.grade.${kind}`)}
            <small>{weights[kind]}%</small>
          </span>
          <input type="range" min="0" max="100" value={scores[kind]} onChange={(event) => setScores({ ...scores, [kind]: event.target.valueAsNumber })} />
          <b>{scores[kind]}</b>
        </label>
      ))}
    </div>
  );
}

type Point = [id: string, icon: LucideIcon];
const checks = (...ids: string[]): Point[] => ids.map((id) => [id, CheckIcon]);

const mediaPoints: Point[] = [
  ["image", ImageIcon],
  ["voice", AudioLinesIcon],
  ["karaoke", MicVocalIcon],
  ["model", BoxIcon],
  ["quiz", CircleHelpIcon],
  ["projector", PresentationIcon],
];

function Story({ id, points, art, children }: { id: string; points: Point[]; art: ReactNode; children?: ReactNode }) {
  const { t } = useI18n();
  return (
    <section className="landing-shell story" data-story={id} aria-labelledby={`${id}-title`}>
      {art}
      <div className="story-copy">
        <p className="story-eyebrow">{t(`landing.${id}.eyebrow`)}</p>
        <h2 id={`${id}-title`}>{t(`landing.${id}.title`)}</h2>
        <p>{t(`landing.${id}.body`)}</p>
        <ul role="list" data-columns={points.length > 3 ? "" : undefined}>
          {points.map(([point, Icon]) => (
            <li key={point}>
              <Icon size={20} aria-hidden />
              {t(`landing.${id}.${point}`)}
            </li>
          ))}
        </ul>
        {children}
      </div>
    </section>
  );
}

const framed = (art: ReactNode) => <div className="story-art">{art}</div>;

export function Stories() {
  const { t } = useI18n();
  return (
    <>
      <Story id="media" points={mediaPoints} art={framed(<MediaPhone />)}>
        <Link href="/demo" className="story-demo">
          <Image src="/demo/slide-fotosintesis-1.webp" alt="" width={1200} height={900} sizes="96px" />
          <span>
            <strong>{t("landing.media.example")}</strong>
            {t("landing.openDemo")}
          </span>
        </Link>
      </Story>
      <Story id="grades" points={checks("trace", "remedial", "export")} art={framed(<GradeWindow />)} />
      <Story id="room" points={checks("share", "progress", "approve")} art={framed(<PinPhone />)} />
    </>
  );
}

export function Privacy({ paused }: { paused: boolean }) {
  return (
    <Story
      id="privacy"
      points={checks("email", "guardian", "notes", "toolkit", "pin")}
      art={
        <div className="story-buddy">
          <CharacterStage scenes="safe" paused={paused} />
        </div>
      }
    />
  );
}

const trios: Record<"daily" | "manage", [id: string, icon: LucideIcon, art: () => ReactNode][]> = {
  daily: [
    ["schedule", CalendarDaysIcon, SchedulePhone],
    ["attendance", ClipboardCheckIcon, AttendancePhone],
    ["journal", NotebookPenIcon, JournalPhone],
  ],
  manage: [
    ["folders", FolderIcon, FolderPhone],
    ["toolkit", DicesIcon, PickerPhone],
    ["notes", StarIcon, NotesPhone],
  ],
};

export function PhoneTrio({ id }: { id: keyof typeof trios }) {
  const { t } = useI18n();
  return (
    <section className="landing-shell trio" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{t(`landing.${id}`)}</h2>
      <ul role="list">
        {trios[id].map(([item, Icon, Art]) => (
          <li key={item} data-item={item}>
            <div className="trio-art">
              <Art />
            </div>
            <h3>
              <Icon size={19} aria-hidden />
              {t(`landing.${id}.${item}`)}
            </h3>
            <p>{t(`landing.${id}.${item}Hint`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
