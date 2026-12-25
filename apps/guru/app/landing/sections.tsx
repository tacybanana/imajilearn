"use client";

import { useI18n } from "@imajilearn/ui";
import {
  BookOpenIcon,
  BoxIcon,
  CalendarDaysIcon,
  CheckIcon,
  ClipboardListIcon,
  CompassIcon,
  FileTextIcon,
  LayoutGridIcon,
  LoaderCircleIcon,
  LogInIcon,
  MusicIcon,
  NotebookPenIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  PresentationIcon,
  TriangleAlertIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLink } from "../brand";
import { MediaIcon } from "../media-icon";
import { Buddy } from "./buddies";
import { CharacterStage } from "./characters";
import { SchedulePhone } from "./phones";
import { DemoVideo } from "./video";

const formats = [
  ["reading", BookOpenIcon, "reading"],
  ["slides", PresentationIcon, "slides"],
  ["song", MusicIcon, "song"],
  ["visual", BoxIcon, "visual"],
  ["exam", FileTextIcon, "landing.inside.examTitle"],
  ["lkpd", ClipboardListIcon, "landing.inside.lkpdTitle"],
] as const;

export function FormatDetails() {
  const { t } = useI18n();
  return (
    <section className="format-details" aria-labelledby="inside-title">
      <div className="landing-shell">
        <h2 id="inside-title">{t("landing.inside")}</h2>
        <ul role="list">
          {formats.map(([id, Icon, title]) => (
            <li key={id} data-format={id}>
              <h3>
                <Icon size={19} aria-hidden />
                {t(title)}
              </h3>
              <p>{t(`landing.inside.${id}`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const steps = [
  ["source", "upload"],
  ["reading", "choose"],
  ["slides", "present"],
] as const;

export function Workflow() {
  const { t } = useI18n();
  return (
    <section className="landing-section" id="cara-kerja" aria-labelledby="workflow-title">
      <div className="landing-shell">
        <h2 id="workflow-title">{t("landing.workflow")}</h2>
        <ol className="workflow-steps">
          {steps.map(([icon, step]) => (
            <li key={step}>
              <MediaIcon kind={icon} />
              <h3>{t(`landing.${step}`)}</h3>
              <p>{t(`landing.${step}Hint`)}</p>
            </li>
          ))}
        </ol>
      </div>
      <DemoVideo />
    </section>
  );
}

const scores = [
  ["7A", 86, 92],
  ["7B", 78, 88],
  ["7C", 95, 84],
];

const capabilities: Record<string, ReactNode> = {
  source: (
    <>
      <span className="bento-page">PDF</span>
      <span className="bento-page">TXT</span>
    </>
  ),
  projector: (
    <div className="bento-projector">
      <Buddy kind="star" />
      <Buddy kind="bulb" />
    </div>
  ),
  print: (
    <>
      <span className="bento-sheet" />
      <span className="bento-sheet" />
      <span className="bento-sheet">A4</span>
    </>
  ),
  excel: (
    <div className="bento-grid">
      {scores
        .flatMap(([, ...marks], row) => [row + 1, ...marks])
        .map((cell, index) => (
          <span key={index}>{cell}</span>
        ))}
    </div>
  ),
  mobile: (
    <div className="bento-phone">
      <Buddy kind="rocket" />
    </div>
  ),
  bilingual: (
    <>
      <span className="bento-bubble" lang="id">
        Halo!
      </span>
      <span className="bento-bubble" lang="en">
        Hello!
      </span>
    </>
  ),
};

export function Capabilities() {
  const { t } = useI18n();
  return (
    <section className="landing-section landing-shell" aria-labelledby="capabilities-title">
      <h2 id="capabilities-title">{t("landing.capabilities")}</h2>
      <ul className="bento" role="list">
        {Object.entries(capabilities).map(([id, picture]) => (
          <li key={id} data-card={id}>
            <div className="bento-art" aria-hidden>
              {picture}
            </div>
            <h3>{t(`landing.cap.${id}`)}</h3>
            <p>{t(`landing.cap.${id}Hint`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Surfaces() {
  const { t } = useI18n();
  return (
    <section className="landing-shell surfaces" aria-labelledby="surfaces-title">
      <h2 id="surfaces-title">{t("landing.surfaces")}</h2>
      <div className="surfaces-grid">
        <article>
          <div className="surface-art" aria-hidden>
            <div className="browser">
              <div className="browser-rail">
                {[LayoutGridIcon, FileTextIcon, CalendarDaysIcon, NotebookPenIcon].map((Icon, index) => (
                  <Icon key={index} size={18} />
                ))}
              </div>
              <div className="browser-page">
                <strong>{t("landing.mock.create")}</strong>
                <div className="browser-tiles">
                  {formats.map(([id, Icon, title]) => (
                    <span key={id} data-format={id}>
                      <Icon size={22} />
                      {t(title)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <h3>{t("landing.surfaces.web")}</h3>
          <p>{t("landing.surfaces.webHint")}</p>
        </article>
        <article>
          <div className="surface-art">
            <SchedulePhone />
          </div>
          <h3>{t("landing.surfaces.phone")}</h3>
          <p>{t("landing.surfaces.phoneHint")}</p>
        </article>
      </div>
    </section>
  );
}

function DetailArt({ id }: { id: string }) {
  const { t } = useI18n();
  switch (id) {
    case "jobs":
      return (
        <div className="toast-stack">
          <div>
            <LoaderCircleIcon className="toast-spin" size={24} />
            <span>
              <small>{t("song")}</small>
              {t("landing.mock.making")}
            </span>
          </div>
          <div>
            <CheckIcon size={24} />
            <span>
              <small>{t("slides")}</small>
              {t("landing.mock.ready")}
            </span>
          </div>
        </div>
      );
    case "clash":
      return (
        <div className="clash">
          {["math", "art"].map((subject) => (
            <div key={subject}>
              <small>09.15</small>
              {t(`landing.mock.${subject}`)}
            </div>
          ))}
          <b>
            <TriangleAlertIcon size={19} />
            {t("landing.mock.clash")}
          </b>
        </div>
      );
    case "missing":
      return (
        <ul className="missing">
          {[
            ["science", "monday"],
            ["math", "tuesday"],
          ].map(([subject, day]) => (
            <li key={subject}>
              <span>
                <b>{t(`landing.mock.${subject}`)}</b>
                <small>{t(`landing.mock.${day}`)}</small>
              </span>
              <em>{t("landing.mock.unrecorded")}</em>
            </li>
          ))}
        </ul>
      );
    default:
      return <p className="parent-message">{t("landing.mock.message")}</p>;
  }
}

export function Details() {
  const { t } = useI18n();
  return (
    <section className="landing-shell details" aria-labelledby="details-title">
      <h2 id="details-title">{t("landing.details")}</h2>
      <ul role="list">
        {["jobs", "clash", "missing", "parent"].map((id) => (
          <li key={id}>
            <div className="detail-art" aria-hidden>
              <DetailArt id={id} />
            </div>
            <h3>{t(`landing.details.${id}`)}</h3>
            <p>{t(`landing.details.${id}Hint`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Only topics that have a model in the visual catalogue. */
const topicRows = [
  ["photosynthesis", "earth", "solar", "solids", "net", "clotting"],
  ["breathing", "circuit", "foodchain", "map", "angklung", "discussion"],
];

export function Topics({ paused, onPausedChange }: { paused: boolean; onPausedChange: (paused: boolean) => void }) {
  const { t } = useI18n();
  return (
    <section className="topics" aria-labelledby="topics-title" data-paused={paused ? "" : undefined}>
      <div className="landing-shell topics-head">
        <h2 id="topics-title">{t("landing.topics")}</h2>
        <button type="button" className="topics-pause" onClick={() => onPausedChange(!paused)} aria-label={t(paused ? "landing.playMotion" : "landing.pauseMotion")}>
          {paused ? <PlayIcon size={18} aria-hidden /> : <PauseIcon size={18} aria-hidden />}
        </button>
        <Link href="/demo" className="landing-button landing-button-soft">
          <CompassIcon size={18} aria-hidden />
          {t("landing.openDemo")}
        </Link>
      </div>
      {topicRows.map((row, index) => (
        <div className="topics-row" key={index}>
          {/* The second list only closes the loop. */}
          {[false, true].map((copy) => (
            <ul key={String(copy)} role="list" aria-hidden={copy || undefined}>
              {row.map((topic) => (
                <li key={topic} data-topic={topic}>
                  <h3>{t(`landing.topic.${topic}`)}</h3>
                  <p>{t(`landing.topic.${topic}Hint`)}</p>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ))}
    </section>
  );
}

export function Faq() {
  const { t } = useI18n();
  return (
    <section className="landing-section landing-shell landing-faq" id="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">{t("landing.faq")}</h2>
      <div>
        {[1, 2, 3, 4, 5, 6].map((item) => (
          <details key={item}>
            <summary>
              {t(`landing.faq${item}`)}
              <PlusIcon size={22} aria-hidden />
            </summary>
            <p>{t(`landing.faq${item}Answer`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function ClosingCall({ paused }: { paused: boolean }) {
  const { t } = useI18n();
  return (
    <section className="landing-shell landing-cta" aria-labelledby="cta-title">
      <div className="landing-cta-copy">
        <h2 id="cta-title">{t("landing.cta")}</h2>
        <div className="landing-actions">
          <Link href="/demo" className="landing-button">
            <CompassIcon size={20} aria-hidden />
            {t("landing.demo")}
          </Link>
          <Link href="/masuk" className="landing-button landing-button-soft">
            <LogInIcon size={20} aria-hidden />
            {t("landing.teacherLogin")}
          </Link>
        </div>
      </div>
      <CharacterStage scenes="cta" paused={paused} />
    </section>
  );
}

const columns = [
  [
    "media",
    [
      ["#fitur", "landing.navFeatures"],
      ["#topics-title", "landing.footer.topics"],
      ["#cara-kerja", "landing.navWorkflow"],
    ],
  ],
  [
    "class",
    [
      ["#daily-title", "landing.footer.daily"],
      ["#grades-title", "landing.grades.eyebrow"],
      ["#room-title", "landing.room.eyebrow"],
      ["#manage-title", "landing.manage.toolkit"],
      ["#privacy-title", "landing.privacy.eyebrow"],
    ],
  ],
  [
    "start",
    [
      ["/demo", "landing.demo"],
      ["/daftar", "registerTeacher"],
      ["/masuk", "landing.teacherLogin"],
      ["#faq", "landing.navFaq"],
    ],
  ],
] as const;

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="landing-footer landing-shell">
      <BrandLink href="#awal" className="landing-brand" mark={40} wordmark={150} />
      <nav aria-label={t("landing.footerNav")}>
        {columns.map(([id, links]) => (
          <div key={id}>
            <h2>{t(`landing.footer.${id}`)}</h2>
            <ul role="list">
              {links.map(([href, label]) => (
                <li key={href}>{href.startsWith("#") ? <a href={href}>{t(label)}</a> : <Link href={href}>{t(label)}</Link>}</li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <small>© 2026 ImajiLearn</small>
    </footer>
  );
}
