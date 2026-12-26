"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Dialog, Dismiss, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { ArrowRightIcon, CircleAlertIcon, HistoryIcon, PlusIcon, RefreshCwIcon, SlidersHorizontalIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { Mascot } from "../../../mascot";
import { progressText, studioOf, type Kind, type Media } from "../../../studio/kinds";
import { Progress } from "../../../studio/media-jobs";
import { ShareLink } from "../../../classwork/share-link";
import { SubmitToSchool } from "../../../classwork/submit-to-school";
import { MediaList } from "../../../studio/media-list";
import { Result, SearchBox } from "../../../studio/media-studio";
import { pageText } from "../../../studio/pages";
import { SectionPicker } from "../../../studio/section-picker";
import { useGeneration } from "../../../studio/use-generation";

type Detail = Schemas["MaterialDetail"];

/** What one studio has made from a material. A finished result for the whole material opens at once. */
export function MaterialMedia({ material, kind }: { material: Detail; kind: Kind }) {
  const { t } = useI18n();
  const router = useRouter();
  const studio = studioOf(kind);
  const name = t(studio.name);
  const href = `/materi/${material.id}/${studio.segment}`;
  const search = useSearchParams();
  const [query, setQuery] = useState("");
  const filter = useDeferredValue(query.trim());
  const [making, setMaking] = useState<{ draft?: Media }>();
  const list = useLoad(filter, () => call(api.GET("/api/v1/media", { params: { query: { kind, materialId: material.id, q: filter } } })));
  const whole = search.has("riwayat") || filter ? undefined : list.data?.items.find((item) => item.generatedAt && item.pages.length === 0);
  const resultId = search.get("hasil") ?? whole?.id;
  if (resultId) {
    return (
      <div className="material-panel material-output-page">
        <div className="material-output-bar">
          <button type="button" className="material-history-return" onClick={() => router.push(`${href}?riwayat=1`, { scroll: false })}>
            <HistoryIcon size={18} aria-hidden />
            {t("studio.mediaHistory", { name })}
          </button>
          <ShareLink source="MATERIAL" id={material.id} kind={kind} mediaId={resultId} size={16} />
          <SubmitToSchool kind="MATERIAL" id={material.id} mediaId={resultId} title={`${material.title} · ${name}`} />
        </div>
        <Result key={resultId} id={resultId} name={name} />
      </div>
    );
  }
  return (
    <div className="material-panel material-output-page">
      <div className="material-history-heading">
        <h2>
          <HistoryIcon size={24} aria-hidden />
          {t("studio.history")}
        </h2>
        {!material.archived && (
          <button type="button" className="btn btn-primary" disabled={!list.data} onClick={() => setMaking({})}>
            <PlusIcon size={18} aria-hidden />
            {t("studio.createNamed", { name })}
          </button>
        )}
      </div>
      <SearchBox label={t("studio.searchMediaByName", { name })} value={query} onChange={setQuery} />
      <MediaList
        label={t("studio.mediaHistory", { name })}
        empty={filter ? t("studio.noSearchResults") : t("studio.noMediaYet", { name })}
        items={list.data?.items}
        error={list.error}
        onRetry={list.reload}
        hrefOf={(media) => `${href}?hasil=${media.id}`}
        onResume={(draft) => setMaking({ draft })}
      />
      {making && (
        <GenerateDialog
          key={making.draft?.id ?? "new"}
          material={material}
          kind={kind}
          draft={making.draft}
          onClose={() => {
            setMaking(undefined);
            list.reload();
          }}
          onReady={(media) => router.push(`${href}?hasil=${media.id}`, { scroll: false })}
        />
      )}
    </div>
  );
}

type GenerateProps = { material: Detail; kind: Kind; draft?: Media; onClose: () => void; onReady: (media: Media) => void };

function GenerateDialog({ material, kind, draft, onClose, onReady }: GenerateProps) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const name = t(studioOf(kind).name);
  const [pages, setPages] = useState(draft?.pages ?? []);
  // Nothing useful can be made from the whole file, so the first step is to pick a part of it.
  const [selecting, setSelecting] = useState(material.pages > 0 && !draft && material.problem !== "");
  const { start, release, media, working, error } = useGeneration(onReady);
  const question = draft ? t("studio.confirmCompleteMedia", { name }) : t(`studio.confirmCreate.${kind}`);
  const title = working && media ? progressText(t, media) : selecting ? t("studio.selectSection") : question;
  return (
    <Dialog
      title={title}
      className="material-generate-dialog"
      intro={
        <>
          <Mascot kind="book" />
          <p className="material-generate-source">{material.title}</p>
        </>
      }
      onClosing={release}
      onClose={onClose}
    >
      {working ? (
        <Progress compact />
      ) : (
        <>
          {selecting ? (
            <SectionPicker material={material} pages={pages} onChange={setPages} />
          ) : (
            material.pages > 0 && (
              <div className="material-generation-scope">
                <span>{pages.length ? `${t("studio.pagePrefix")}${pageText(pages)}` : t("studio.wholeMaterial")}</span>
                <button type="button" className="source-section-manual" onClick={() => setSelecting(true)}>
                  <SlidersHorizontalIcon size={16} aria-hidden />
                  {t("studio.changeMaterialSection")}
                </button>
              </div>
            )
          )}
          {error && (
            <p className="material-generate-error" role="alert">
              <CircleAlertIcon size={18} aria-hidden />
              <span>{errorText(error)}</span>
            </p>
          )}
          <footer className="source-actions">
            <Dismiss>{t("studio.later")}</Dismiss>
            {selecting && (
              <button type="button" className="btn" onClick={() => setSelecting(false)}>
                {t("studio.back")}
              </button>
            )}
            {!selecting && (
              <button type="button" className="btn btn-primary" onClick={() => start(kind, material.id, pages)}>
                {error ? <RefreshCwIcon size={17} aria-hidden /> : <ArrowRightIcon size={17} aria-hidden />}
                {error ? t("retry") : draft ? t("studio.continue") : t("studio.createNamed", { name })}
              </button>
            )}
          </footer>
        </>
      )}
    </Dialog>
  );
}
