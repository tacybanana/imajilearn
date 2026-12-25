"use client";

import { api, call } from "@imajilearn/api-client";
import { useI18n, useLoad } from "@imajilearn/ui";
import { ArrowLeftIcon, FileSpreadsheetIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { loadSubjects, Problem } from "../../classwork/shell";
import { Skeleton } from "../../skeleton";
import { useDocumentActions } from "../documents/library";
import { useDocument, type Store } from "../documents/use-document";
import { loadMaterials } from "../load";
import "../studio.css";
import type { Worksheet } from "./worksheet";
import { WorksheetConfig } from "./worksheet-config";
import { WorksheetLibrary } from "./worksheet-library";
import { WorksheetViewer } from "./worksheet-viewer";
import "./worksheets.css";

const byId = (id: string) => ({ params: { path: { id } } });

const store: Store<Worksheet> = {
  get: (id) => call(api.GET("/api/v1/worksheets/{id}", byId(id))),
  save: ({ id, version, title, subject, grade, body }) => call(api.PUT("/api/v1/worksheets/{id}", { ...byId(id), body: { version, title, subject, grade, body } })),
  generate: ({ id, version }) => call(api.POST("/api/v1/worksheets/{id}/generation", { ...byId(id), body: { version } })),
  stop: (id) => call(api.DELETE("/api/v1/worksheets/{id}/generation", byId(id))),
};

export const loadWorksheets = () => call(api.GET("/api/v1/worksheets"));
const loadHome = () =>
  Promise.all([loadMaterials(), loadSubjects(), loadWorksheets()]).then(([materials, subjects, { items, limit }]) => ({ materials, subjects, worksheets: items, limit }));

const actions = {
  copy: (id: string, newId: string) => call(api.POST("/api/v1/worksheets/{id}/copies", { ...byId(id), body: { id: newId } })),
  remove: (id: string, version: number) => call(api.DELETE("/api/v1/worksheets/{id}", { params: { path: { id }, query: { version } } })),
  texts: { copied: "studio.worksheetDuplicated", deleted: "studio.worksheetDeleted", consequence: "studio.worksheetDeleteConsequence", remove: "studio.deleteWorksheet" },
};

export function WorksheetStudio() {
  const { t } = useI18n();
  const id = useSearchParams().get("hasil");
  return (
    <main id="main" className="media-studio material-page lkpd-studio-page">
      <header className="media-studio-header lkpd-no-print">
        <Link className="material-return" href="/buat-media">
          <ArrowLeftIcon size={18} aria-hidden />
          {t("studio.createMedia")}
        </Link>
        <div>
          <FileSpreadsheetIcon size={28} aria-hidden />
          <h1>{t("studio.lkpd")}</h1>
        </div>
      </header>
      <div className="material-panel">
        <div className="lkpd-studio">{id ? <Opened key={id} id={id} /> : <Home />}</div>
      </div>
    </main>
  );
}

function Home() {
  const { t } = useI18n();
  const router = useRouter();
  const search = useSearchParams();
  const { copy, remove, question } = useDocumentActions(actions);
  const { data, error, reload } = useLoad("worksheets", loadHome);
  if (!data) return error ? <Problem error={error} retry={reload} /> : <Skeleton kind="schedule-page" label={t("studio.loadingWorksheetStudio")} />;
  const { materials, subjects, worksheets, limit } = data;
  const materialId = search.get("materi");
  const open = ({ id }: { id: string }) => router.push(`/lkpd?hasil=${id}`);
  if (search.has("create") || materialId) {
    const from = materials.find(({ id, archived }) => id === materialId && !archived);
    return (
      <WorksheetConfig
        materials={materials}
        subjects={subjects}
        used={worksheets.length}
        limit={limit}
        from={from}
        onCancel={worksheets.length || from ? () => router.push("/lkpd") : undefined}
        onCreated={open}
      />
    );
  }
  return (
    <>
      <WorksheetLibrary
        documents={worksheets}
        limit={limit}
        onNew={() => router.push("/lkpd?create=1")}
        onOpen={(id) => open({ id })}
        onCopy={async (worksheet) => {
          if (await copy(worksheet)) reload();
        }}
        onDelete={remove}
      />
      {question(reload)}
    </>
  );
}

function Opened({ id }: { id: string }) {
  const { t } = useI18n();
  const { data, error, reload } = useLoad(id, () => store.get(id));
  if (!data) return error ? <Problem error={error} retry={reload} /> : <Skeleton kind="schedule-page" label={t("studio.loadingWorksheetStudio")} />;
  return <Editor worksheet={data} />;
}

function Editor({ worksheet }: { worksheet: Worksheet }) {
  const router = useRouter();
  const { copy, remove, question } = useDocumentActions(actions);
  const editor = useDocument(worksheet, store, { manual: true });
  const leave = () => {
    editor.discard();
    router.push("/lkpd");
  };
  return (
    <>
      <WorksheetViewer
        editor={editor}
        onBack={leave}
        onDuplicate={async () => {
          const made = await copy(editor.document);
          if (!made) return;
          editor.discard();
          router.push(`/lkpd?hasil=${made.id}`);
        }}
        onDelete={() => remove(editor.document)}
      />
      {question(leave)}
    </>
  );
}
