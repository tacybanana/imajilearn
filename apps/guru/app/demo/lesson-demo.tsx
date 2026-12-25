"use client";

import { LanguageSwitcher, useI18n } from "@imajilearn/ui";
import { ArrowLeftIcon, FileTextIcon, LanguagesIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { studios, type Kind } from "../studio/kinds";
import { ReadingView } from "../studio/reading-view";
import { SlidesView } from "../studio/slides-view";
import { SongView } from "../studio/song-view";
import "../studio/studio.css";
import { TabArt } from "../studio/tab-art";
import { VisualView } from "../studio/visual-view";
import "./lesson-demo.css";
import sample from "./sample.json";
import type { Visual } from "../studio/visual/kit";

const picture = (kind: string) => (index: number) => `/demo/${kind}-fotosintesis-${index + 1}.webp`;

const results: Record<Kind, ReactNode> = {
  reading: <ReadingView reading={sample.reading} pictureOf={picture("bacaan")} />,
  slides: <SlidesView deck={sample.slides} pictureOf={picture("slide")} />,
  song: <SongView song={sample.song} audioOf={() => "/demo/rahasia-daun-hijau.mp3"} />,
  visual: <VisualView visual={sample.visual as Visual} />,
};

/** One lesson with everything the studio makes from it. Nobody has to sign in, and nothing is asked from the server. */
export function LessonDemo() {
  const { t } = useI18n();
  const segment = useSearchParams().get("media");
  const active = studios.find((studio) => studio.segment === segment);
  const tab = (kind: Kind | "source", label: string, short: string, href: string) => (
    <Link key={kind} href={href} aria-label={t(label)} aria-current={kind === (active?.kind ?? "source") ? "page" : undefined}>
      <TabArt kind={kind} pdf />
      <span className="material-tab-label">{t(label)}</span>
      <span className="material-tab-label-short">{t(short)}</span>
    </Link>
  );
  return (
    <main id="main" className="material-page landing-lesson">
      <header className="material-navigation">
        <Link href="/" className="material-return material-library-link">
          <ArrowLeftIcon size={18} aria-hidden />
          {t("demo.home")}
        </Link>
        <LanguageSwitcher icon={<LanguagesIcon size={18} aria-hidden />} />
        <nav className="material-tabs" aria-label={t("demo.navigation")}>
          <div className="material-tab-group">{studios.map(({ kind, label, segment }) => tab(kind, label, `studio.${kind}Short`, `/demo?media=${segment}`))}</div>
          <div className="material-tab-source">{tab("source", "studio.source", "studio.source", "/demo")}</div>
        </nav>
      </header>
      <div className="material-panel material-output-page" key={segment}>
        {active ? results[active.kind] : <Source />}
      </div>
    </main>
  );
}

function Source() {
  const { t } = useI18n();
  const pages = [1, 2, 3];
  return (
    <div className="material-source-sections">
      <nav className="source-section-picker material-source-sidebar" aria-label={t("demo.sourcePages")}>
        <ul>
          {pages.map((page) => (
            <li key={page}>
              <a className="demo-source-link" href={`#halaman-${page}`}>
                <FileTextIcon size={18} aria-hidden />
                {t("demo.page", { page })}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="material-source-inner">
        <h1>{t("demo.title")}</h1>
        <div className="material-source-text">
          {pages.map((page) => (
            <div className="material-source-page" id={`halaman-${page}`} key={page}>
              <Image className="material-pdf-preview" src={`/demo/fotosintesis-${page}.jpg`} width={1273} height={1801} alt={t("demo.sourcePage", { page })} unoptimized />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
