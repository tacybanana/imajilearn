"use client";

import { useI18n } from "@imajilearn/ui";
import { BookOpenCheckIcon, BookOpenTextIcon, BoxIcon, ClipboardCheckIcon, ExternalLinkIcon, FileSpreadsheetIcon, Music2Icon, PanelsTopLeftIcon, SparklesIcon } from "lucide-react";
import Image from "next/image";
import { Mascot } from "../../mascot";
import "../../studio/studio.css";
import { MaterialLibrary } from "./material-library";

const tools = [
  { href: "/bacaan?create=1", label: "studio.illustratedReading", Icon: BookOpenTextIcon, tone: "blue" },
  { href: "/slide?create=1", label: "studio.slides", Icon: PanelsTopLeftIcon, tone: "sage" },
  { href: "/lagu?create=1", label: "studio.learningSong", Icon: Music2Icon, tone: "pink" },
  { href: "/visual?create=1", label: "studio.interactiveVisual", Icon: BoxIcon, tone: "yellow" },
  { href: "/ujian?create=1", label: "studio.examStudio", Icon: ClipboardCheckIcon, tone: "lilac" },
  { href: "/lkpd?create=1", label: "studio.lkpd", Icon: FileSpreadsheetIcon, tone: "mint" },
  { href: "/modul-ajar?create=1", label: "studio.lessonPlan", Icon: BookOpenCheckIcon, tone: "blue" },
];

export function CreateMedia() {
  const { t } = useI18n();
  return (
    <div className="create-media">
      <section className="create-media-welcome" aria-labelledby="create-media-title">
        <h1 id="create-media-title">{t("studio.createMediaIntro")}</h1>
        <Image
          className="create-media-header-art"
          src="/illustrations/create-media-paper.webp"
          width={240}
          height={210}
          sizes="(max-width: 600px) 180px, (max-width: 1000px) 190px, 240px"
          alt=""
        />
      </section>
      <section className="create-media-toolkit" aria-labelledby="create-media-tools-title">
        <h2 id="create-media-tools-title">
          {t("studio.createMedia")} <SparklesIcon size={24} aria-hidden />
        </h2>
        <div className="create-media-grid">
          {tools.map(({ href, label, Icon, tone }) => (
            <a
              key={href}
              className={`create-media-card create-media-${tone}`}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("studio.opensNewTab", { name: t(label) })}
            >
              <span className="create-media-icon">
                <Icon size={24} strokeWidth={1.8} aria-hidden />
              </span>
              <span className="create-media-label">{t(label)}</span>
              <ExternalLinkIcon className="create-media-external" size={17} aria-hidden />
            </a>
          ))}
          <div className="create-media-friends" aria-hidden>
            {(["book", "pencil", "pen", "eraser", "correction"] as const).map((kind) => (
              <Mascot key={kind} kind={kind} />
            ))}
          </div>
        </div>
      </section>
      <MaterialLibrary />
    </div>
  );
}
