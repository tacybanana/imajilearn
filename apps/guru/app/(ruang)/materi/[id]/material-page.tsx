"use client";

import type { Schemas } from "@imajilearn/api-client";
import { download, useAccount, useAction, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { ArrowLeftIcon, DownloadIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Problem } from "../../../classwork/shell";
import { Skeleton } from "../../../skeleton";
import { studios, type Kind } from "../../../studio/kinds";
import { loadMaterial } from "../../../studio/load";
import { rememberOpened } from "../../../studio/recent";
import { SectionPicker } from "../../../studio/section-picker";
import "../../../studio/studio.css";
import { TabArt, type Tab } from "../../../studio/tab-art";
import { MaterialWorksheets } from "../../../studio/worksheets/material-worksheets";
import { MaterialMedia } from "./material-media";
import { SourceView } from "./source-view";

type Detail = Schemas["MaterialDetail"];

export function MaterialPage({ id, kind }: { id: string; kind?: Kind | "worksheet" }) {
  const { t } = useI18n();
  const { me } = useAccount();
  const { data, error, reload } = useLoad(id, () => loadMaterial(id));
  const active = data && !data.archived;
  useEffect(() => {
    if (active) rememberOpened(me.id, id);
  }, [active, me.id, id]);
  if (error && !data) return <Problem error={error} retry={reload} />;
  if (!data) return <Skeleton label={t("studio.loadingSource")} />;
  return (
    <div className="material-page">
      <Navigation material={data} kind={kind} />
      {kind === "worksheet" ? <MaterialWorksheets material={data} /> : kind ? <MaterialMedia key={kind} material={data} kind={kind} /> : <Source material={data} />}
    </div>
  );
}

function Navigation({ material, kind }: { material: Detail; kind?: Kind | "worksheet" }) {
  const { t } = useI18n();
  const href = `/materi/${material.id}`;
  const tab = (art: Tab, label: string, short: string, to: string, current: boolean) => (
    <Link key={art} href={to} aria-label={t(label)} aria-current={current ? "page" : undefined}>
      <TabArt kind={art} pdf={material.pages > 0} />
      <span className="material-tab-label">{t(label)}</span>
      <span className="material-tab-label-short">{t(short)}</span>
    </Link>
  );
  return (
    <header className="material-navigation">
      <Link className="material-return material-library-link" href={material.subjectId ? `/buat-media?folder=${material.subjectId}#materi` : "/buat-media#materi"}>
        <ArrowLeftIcon size={18} aria-hidden />
        {t("studio.materials")}
      </Link>
      <nav className="material-tabs" aria-label={t("studio.materialMedia")}>
        <div className="material-tab-group">
          {studios.map((studio) => tab(studio.kind, studio.label, `studio.${studio.kind}Short`, `${href}/${studio.segment}`, studio.kind === kind))}
          {tab("worksheet", "studio.lkpd", "studio.lkpd", `${href}/lkpd`, kind === "worksheet")}
        </div>
        <div className="material-tab-source">{tab("source", "studio.source", "studio.source", href, !kind)}</div>
      </nav>
    </header>
  );
}

function Source({ material }: { material: Detail }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const { run, busy, error } = useAction();
  const [pages, setPages] = useState<number[]>([]);
  const [visiblePage, setVisiblePage] = useState(1);
  const { file } = material;
  const body = (
    <>
      <h1>{material.title}</h1>
      {file && (
        <div className="material-source-actions">
          <button
            type="button"
            className="material-source-download"
            disabled={busy}
            aria-label={t("studio.downloadNamed", { name: file.name })}
            onClick={() => run(() => download(`/api/v1/materials/${material.id}/file`))}
          >
            <DownloadIcon size={18} aria-hidden />
            <span>{file.name}</span>
          </button>
        </div>
      )}
      {error && (
        <p className="field-error" role="alert">
          {errorText(error)}
        </p>
      )}
      <SourceView key={pages.join()} material={material} pages={pages} onVisiblePage={setVisiblePage} />
    </>
  );
  return (
    <article className="material-panel material-source">
      {material.pages > 0 ? (
        <div className="material-source-sections">
          <aside className="material-source-sidebar" aria-label={t("studio.materialSections")}>
            <SectionPicker material={material} pages={pages} onChange={setPages} visiblePage={visiblePage} viewing />
          </aside>
          <div className="material-source-inner">{body}</div>
        </div>
      ) : (
        <div className="material-source-inner">{body}</div>
      )}
    </article>
  );
}
