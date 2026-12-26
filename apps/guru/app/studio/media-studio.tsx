"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { asApiError, Dialog, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, FilePenLineIcon, FileTextIcon, HistoryIcon, PlusIcon, SearchIcon, UploadIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { loadSubjects, Problem } from "../classwork/shell";
import { Mascot } from "../mascot";
import { useNotify } from "../notify";
import { Skeleton } from "../skeleton";
import { progressText, studioOf, type Kind, type Media } from "./kinds";
import { loadMaterial, loadMaterials, loadMedia } from "./load";
import { Progress } from "./media-jobs";
import { MediaList } from "./media-list";
import { MediaResult } from "./result";
import { SectionPicker } from "./section-picker";
import { SourceList } from "./source-list";
import { TabArt } from "./tab-art";
import { UploadForm } from "./upload";
import { saveDraft, useGeneration } from "./use-generation";
import "./studio.css";

type Tab = "drafts" | "ready";

/** One studio: its drafts, its history, and the dialog that makes something new. The address decides what is open. */
export function MediaStudio({ kind }: { kind: Kind }) {
  const { t } = useI18n();
  const studio = studioOf(kind);
  const name = t(studio.name);
  const router = useRouter();
  const search = useSearchParams();
  const resultId = search.get("hasil");
  const draftId = search.get("draf");
  return (
    <main id="main" className="media-studio material-page">
      <header className="media-studio-header">
        <Link className="material-return" href={resultId ? studio.route : "/buat-media"}>
          <ArrowLeftIcon size={18} aria-hidden />
          {resultId ? t("studio.mediaHistory", { name }) : t("studio.createMedia")}
        </Link>
        <div>
          <TabArt kind={kind} />
          <h1>{t(studio.label)}</h1>
        </div>
      </header>
      <div className="material-panel">
        {resultId ? (
          <Result key={resultId} id={resultId} name={name} />
        ) : (
          <Library
            kind={kind}
            startTab={search.get("tab") === "drafts" || draftId ? "drafts" : "ready"}
            startNew={search.has("create")}
            draftId={draftId}
            onReady={(media) => router.push(`${studio.route}?hasil=${media.id}`, { scroll: false })}
          />
        )}
      </div>
    </main>
  );
}

export function Result({ id, name }: { id: string; name: string }) {
  const { t } = useI18n();
  const { data, error, reload } = useLoad(id, () => loadMedia(id));
  if (error) return <Problem error={error} retry={reload} />;
  if (!data) return <Skeleton label={t("studio.loadingNamed", { name })} />;
  if (data.generatedAt) return <MediaResult media={data} />;
  return (
    <div className="studio-result-error">
      <p role="alert">{t("studio.mediaIncompleteOpenDraft")}</p>
      <Link className="btn" href={`${studioOf(data.kind).route}?draf=${data.id}`}>
        {t("studio.openDraft")}
      </Link>
    </div>
  );
}

const tabs = [
  { id: "drafts", label: "studio.drafts", Icon: FilePenLineIcon },
  { id: "ready", label: "studio.history", Icon: HistoryIcon },
] as const;

type LibraryProps = { kind: Kind; startTab: Tab; startNew: boolean; draftId: string | null; onReady: (media: Media) => void };

function Library({ kind, startTab, startNew, draftId, onReady }: LibraryProps) {
  const { t } = useI18n();
  const studio = studioOf(kind);
  const name = t(studio.name);
  const errorText = useErrorText();
  const notify = useNotify();
  const [tab, setTab] = useState<Tab>(startTab);
  const [typed, setTyped] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [making, setMaking] = useState<{ draft?: Media } | undefined>(startNew ? {} : undefined);
  const list = useLoad(`${tab}|${page}|${filter}`, () => call(api.GET("/api/v1/media", { params: { query: { kind, tab, page, q: filter } } })));
  const { data } = list;

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilter(typed.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [typed]);
  useEffect(() => {
    if (startNew) window.history.replaceState(null, "", studio.route);
  }, [startNew, studio.route]);
  useEffect(() => {
    if (!draftId) return;
    let live = true;
    loadMedia(draftId).then(
      (draft) => {
        if (!live) return;
        setMaking({ draft });
        window.history.replaceState(null, "", `${studio.route}?tab=drafts`);
      },
      (error: unknown) => live && notify(errorText(asApiError(error)), "error"),
    );
    return () => {
      live = false;
    };
    // Only a new address opens another draft, not a new language or toast.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId]);

  const choose = (next: Tab) => {
    setTab(next);
    setPage(1);
    window.history.replaceState(null, "", studio.route + (next === "drafts" ? "?tab=drafts" : ""));
  };
  return (
    <>
      <div className="studio-library-toolbar">
        <div className="studio-library-tabs" role="group" aria-label={t("studio.mediaList", { name })}>
          {tabs.map(({ id, label, Icon }) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => choose(id)}>
              <Icon size={18} aria-hidden />
              {t(label)}
              {data && <span>{data.counts[id]}</span>}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setMaking({})}>
          <PlusIcon size={18} aria-hidden />
          {t("studio.createNamed", { name })}
        </button>
      </div>
      <SearchBox label={t("studio.searchMediaByName", { name })} value={typed} onChange={setTyped} />
      <MediaList
        label={t(tab === "drafts" ? "studio.draftHistory" : "studio.mediaHistory", { name })}
        empty={filter ? t("studio.mediaNotFoundNamed", { name: t(studio.label) }) : t(tab === "drafts" ? "studio.noMediaDraft" : "studio.noMediaYet", { name })}
        items={data?.items}
        error={list.error}
        onRetry={list.reload}
        hrefOf={(media) => `${studio.route}?hasil=${media.id}`}
        onResume={(draft) => setMaking({ draft })}
      />
      {data && data.pages > 1 && (
        <nav className="studio-library-pagination" aria-label={t("studio.mediaLibraryPages", { name })}>
          <button type="button" className="icon-btn" aria-label={t("studio.previousPage")} disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>
            <ChevronLeftIcon size={20} aria-hidden />
          </button>
          <span aria-live="polite">
            {data.page} / {data.pages}
          </span>
          <button type="button" className="icon-btn" aria-label={t("studio.nextPage")} disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)}>
            <ChevronRightIcon size={20} aria-hidden />
          </button>
        </nav>
      )}
      {making && (
        <CreateDialog
          key={making.draft?.id ?? "new"}
          kind={kind}
          draft={making.draft}
          onClose={(changed) => {
            setMaking(undefined);
            if (changed) choose("drafts");
            list.reload();
          }}
          onReady={onReady}
        />
      )}
    </>
  );
}

export function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="material-history-search">
      <SearchIcon size={20} aria-hidden />
      <input aria-label={label} placeholder={label} value={value} maxLength={200} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

type Detail = Schemas["MaterialDetail"];
type CreateProps = { kind: Kind; draft?: Media; onClose: (changed: boolean) => void; onReady: (media: Media) => void };

function CreateDialog({ kind, draft, onClose, onReady }: CreateProps) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const notify = useNotify();
  const name = t(studioOf(kind).name);
  const materials = useLoad("materials", loadMaterials);
  const subjects = useLoad("subjects", loadSubjects);
  const [stage, setStage] = useState<"sources" | "upload" | "parts">(draft ? "parts" : "sources");
  const [material, setMaterial] = useState<Detail>();
  const [pages, setPages] = useState(draft?.pages ?? []);
  const [failure, setFailure] = useState<unknown>();
  const generation = useGeneration(onReady);

  const open = async (id: string, chosen: number[]) => {
    setFailure(undefined);
    try {
      setMaterial(await loadMaterial(id));
      setPages(chosen);
      setStage("parts");
    } catch (error) {
      setFailure(error);
    }
  };
  useEffect(() => {
    if (!draft) return;
    let live = true;
    loadMaterial(draft.source.id).then(
      (found) => live && setMaterial(found),
      (error: unknown) => live && setFailure(error),
    );
    return () => {
      live = false;
    };
  }, [draft]);

  // Whoever leaves with a choice made finds it again under the drafts.
  const leave = () => {
    const unsaved = stage === "parts" && material && !generation.media && (pages.join() !== draft?.pages.join() || !draft);
    if (!unsaved) return onClose(Boolean(generation.media));
    saveDraft(kind, material.id, pages).then(
      () => onClose(true),
      (error: unknown) => {
        notify(t("studio.draftSaveFailedWithDetail", { detail: errorText(asApiError(error)) }), "error");
        onClose(false);
      },
    );
  };
  const title =
    generation.media && generation.working
      ? progressText(t, generation.media)
      : t(stage === "sources" ? "studio.selectMaterial" : stage === "upload" ? "studio.uploadMaterial" : "studio.selectSection");
  const error = failure ? asApiError(failure) : generation.error;
  return (
    <Dialog
      title={title}
      wide
      className="studio-create"
      intro={
        stage !== "sources" &&
        !generation.working && (
          <button type="button" className="studio-create-back" aria-label={t("studio.backToMaterialPicker")} onClick={() => setStage("sources")}>
            <ArrowLeftIcon size={20} aria-hidden />
          </button>
        )
      }
      onClose={leave}
      onClosing={generation.release}
    >
      {stage === "sources" && (
        <SourceList state={materials} subjects={subjects.data ?? []} onPick={(id) => open(id, [])}>
          <button type="button" className="btn" onClick={() => setStage("upload")}>
            <UploadIcon size={18} aria-hidden />
            {t("studio.upload")}
          </button>
        </SourceList>
      )}
      {stage === "upload" && (
        <UploadForm
          subjects={subjects.data ?? []}
          onSaved={(saved) => {
            materials.reload();
            void open(saved.id, []);
          }}
          cancel={(busy) => (
            <button type="button" className="btn" disabled={busy} onClick={() => setStage("sources")}>
              {t("cancel")}
            </button>
          )}
        />
      )}
      {stage === "parts" &&
        (generation.working ? (
          <Progress />
        ) : material ? (
          <div>
            <p className="studio-chosen-source">
              <FileTextIcon size={18} aria-hidden />
              {material.title}
            </p>
            {material.pages > 0 && <SectionPicker material={material} pages={pages} onChange={setPages} />}
            <button type="button" className="btn btn-primary source-section-create" onClick={() => generation.start(kind, material.id, pages)}>
              {t("studio.createNamed", { name })}
            </button>
          </div>
        ) : (
          !failure && <Skeleton label={t("studio.loadingMaterials")} />
        ))}
      {error && !generation.working && (
        <p className="field-error" role="alert">
          {errorText(error)}
        </p>
      )}
      {!draft && stage === "sources" && materials.data?.length === 0 && (
        <div className="studio-source-empty">
          <Mascot kind="book" />
          <p>{t("studio.noMaterials")}</p>
        </div>
      )}
    </Dialog>
  );
}
