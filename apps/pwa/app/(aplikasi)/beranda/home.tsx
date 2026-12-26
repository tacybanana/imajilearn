"use client";

import { useNow } from "@guru/(ruang)/beranda/home";
import { Mascot } from "@guru/mascot";
import { Problem } from "@guru/classwork/shell";
import { Skeleton } from "@guru/skeleton";
import { loadMaterials } from "@guru/studio/load";
import { useAccount, useI18n, useLoad } from "@imajilearn/ui";
import { ArrowUpRightIcon, BookOpenIcon, BookOpenTextIcon, BoxIcon, ClipboardCheckIcon, FileSpreadsheetIcon, Music2Icon, PanelsTopLeftIcon, UploadIcon } from "lucide-react";
import Link from "next/link";
import { Agenda } from "./agenda";
import "./home.css";

const shortcuts = [
  { label: "pwa.illustratedReading", href: "/materi?jenis=reading", Icon: BookOpenTextIcon, tone: "blue" },
  { label: "pwa.slides", href: "/materi?jenis=slides", Icon: PanelsTopLeftIcon, tone: "sage" },
  { label: "pwa.learningSongs", href: "/materi?jenis=song", Icon: Music2Icon, tone: "pink" },
  { label: "pwa.interactiveVisuals", href: "/materi?jenis=visual", Icon: BoxIcon, tone: "yellow" },
  { label: "pwa.examQuestions", href: "/ujian", Icon: ClipboardCheckIcon, tone: "lilac" },
  { label: "pwa.worksheet", href: "/lkpd", Icon: FileSpreadsheetIcon, tone: "mint" },
  { label: "pwa.upload", href: "/materi?tambah=1", Icon: UploadIcon, tone: "yellow" },
];

const greeting = (hour: number) => (hour < 11 ? "pwa.goodMorning" : hour < 15 ? "pwa.midday" : hour < 18 ? "pwa.afternoon" : "pwa.evening");

export function Home() {
  const { t, lang } = useI18n();
  const { me } = useAccount();
  const now = useNow();
  return (
    <div className="home">
      <section className="home-welcome" aria-labelledby="welcome-name">
        <div>
          <p>{t(now ? greeting(now.getHours()) : "pwa.hello")},</p>
          <h1 id="welcome-name">{me.name}</h1>
          {now && <time>{now.toLocaleDateString(lang === "en" ? "en-GB" : "id-ID", { dateStyle: "full" })}</time>}
        </div>
        <Mascot kind="book" />
      </section>
      <Agenda />
      <nav className="home-shortcuts" aria-label={t("pwa.shortcuts")}>
        {shortcuts.map(({ label, href, Icon, tone }) => (
          <Link href={href} key={href}>
            <span className={`home-shortcut-icon is-${tone}`}>
              <Icon size={26} strokeWidth={1.8} aria-hidden />
            </span>
            <span>{t(label)}</span>
          </Link>
        ))}
      </nav>
      <Latest />
    </div>
  );
}

const loadLatest = () => loadMaterials().then((items) => items.filter((item) => !item.archived).toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)));

function Latest() {
  const { t } = useI18n();
  const { data, error, reload } = useLoad("materials", loadLatest);
  return (
    <section className="home-latest" aria-labelledby="latest-title">
      <h2 id="latest-title">{t("pwa.recentMaterials")}</h2>
      {!data ? (
        error ? (
          <Problem error={error} retry={reload} />
        ) : (
          <Skeleton label={t("pwa.loadingMaterials")} />
        )
      ) : data.length === 0 ? (
        <div className="home-empty-latest">
          <Mascot kind="pencil" mood="think" />
          <p>{t("pwa.noMaterials")}</p>
        </div>
      ) : (
        <ul>
          {data.slice(0, 3).map((item) => (
            <li key={item.id}>
              <Link href={`/materi/${item.id}`}>
                <span className="home-latest-icon">
                  <BookOpenIcon size={22} aria-hidden />
                </span>
                <strong>{item.title}</strong>
                <ArrowUpRightIcon size={19} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
