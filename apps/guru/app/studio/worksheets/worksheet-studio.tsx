"use client";

import { api, call } from "@imajilearn/api-client";
import { asApiError, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { ArrowLeftIcon, FileSpreadsheetIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { loadSubjects, Problem } from "../../classwork/shell";
import { AskDelete, useNotify } from "../../notify";
import { Skeleton } from "../../skeleton";
import { useDocument, type DocumentInfo, type Store } from "../documents/use-document";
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

/** Copying and deleting work the same in the library and in an open worksheet. */
function useActions() {
  const { t } = useI18n();
  const errorText = useErrorText();
  const notify = useNotify();
  const [deleting, setDeleting] = useState<DocumentInfo>();
  return {
    copy: async ({ id }: DocumentInfo) => {
      try {
        const copy = await call(api.POST("/api/v1/worksheets/{id}/copies", { ...byId(id), body: { id: crypto.randomUUID() } }));
        notify(t("studio.worksheetDuplicated"));
        return copy;
      } catch (error) {
        notify(errorText(asApiError(error)), "error");
      }
    },
    remove: setDeleting,
    question: (onDone: () => void) =>
      deleting && (
        <AskDelete
          title={t("studio.confirmDeleteNamed", { name: deleting.title })}
          body={<p>{t("studio.worksheetDeleteConsequence")}</p>}
          action={t("studio.deleteWorksheet")}
          onClose={() => setDeleting(undefined)}
          onConfirm={async () => {
            await call(api.DELETE("/api/v1/worksheets/{id}", { params: { path: { id: deleting.id }, query: { version: deleting.version } } }));
            notify(t("studio.worksheetDeleted"), "delete");
            onDone();
          }}
        />
      ),
  };
}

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
  const actions = useActions();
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
        worksheets={worksheets}
        limit={limit}
        onNew={() => router.push("/lkpd?create=1")}
        onOpen={(id) => open({ id })}
        onCopy={async (worksheet) => {
          if (await actions.copy(worksheet)) reload();
        }}
        onDelete={actions.remove}
      />
      {actions.question(reload)}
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
  const actions = useActions();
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
          const copy = await actions.copy(editor.document);
          if (!copy) return;
          editor.discard();
          router.push(`/lkpd?hasil=${copy.id}`);
        }}
        onDelete={() => actions.remove(editor.document)}
      />
      {actions.question(leave)}
    </>
  );
}
