"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { ArrowLeftIcon, ClipboardCheckIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { loadSubjects, Problem } from "../../classwork/shell";
import { Skeleton } from "../../skeleton";
import { useDocument, type Store } from "../documents/use-document";
import { loadMaterials } from "../load";
import "../studio.css";
import type { Exam } from "./exam";
import { ExamConfig } from "./exam-config";
import { ExamLibrary } from "./exam-library";
import { ExamPaper } from "./exam-paper";
import "./exams.css";

const byId = (id: string) => ({ params: { path: { id } } });
const save = ({ id, version, title, subject, grade, body }: Exam) => call(api.PUT("/api/v1/exams/{id}", { ...byId(id), body: { version, title, subject, grade, body } }));

const store: Store<Exam> = {
  get: (id) => call(api.GET("/api/v1/exams/{id}", byId(id))),
  save,
  generate: ({ id, version }) => call(api.POST("/api/v1/exams/{id}/generation", { ...byId(id), body: { version } })),
  stop: (id) => call(api.DELETE("/api/v1/exams/{id}/generation", byId(id))),
};

const loadLibrary = () =>
  Promise.all([loadMaterials(), loadSubjects(), call(api.GET("/api/v1/exams"))]).then(([materials, subjects, exams]) => ({ materials, subjects, exams: exams.items }));

export function ExamStudio() {
  const { t } = useI18n();
  const id = useSearchParams().get("hasil");
  return (
    <main id="main" className="media-studio material-page exam-studio">
      <header className="media-studio-header">
        <Link className="material-return" href="/buat-media">
          <ArrowLeftIcon size={18} aria-hidden />
          {t("studio.createMedia")}
        </Link>
        <div>
          <ClipboardCheckIcon size={28} aria-hidden />
          <h1>{t("studio.examStudio")}</h1>
        </div>
      </header>
      <div className="material-panel exam-main">{id ? <Opened key={id} id={id} /> : <Home />}</div>
    </main>
  );
}

function Home() {
  const { t } = useI18n();
  const router = useRouter();
  const { data, error, reload } = useLoad("exams", loadLibrary);
  const open = (id: string) => router.push(`/ujian?hasil=${id}`);
  if (!data) return error ? <Problem error={error} retry={reload} /> : <Skeleton kind="schedule-page" label={t("studio.loadingExam")} />;
  return (
    <>
      <ExamConfig {...data} onCreated={open} />
      {data.exams.length > 0 && (
        <ExamLibrary
          exams={data.exams}
          onOpen={open}
          onChange={reload}
          actions={{
            rename: async (exam, title) => {
              await save({ ...(await store.get(exam.id)), version: exam.version, title });
            },
            copy: (exam) => copy(exam.id),
            remove: async ({ id, version }) => {
              await call(api.DELETE("/api/v1/exams/{id}", { params: { path: { id }, query: { version } } }));
            },
          }}
        />
      )}
    </>
  );
}

const copy = (id: string, variant?: Schemas["DocumentCopyBody"]["variant"]) =>
  call(api.POST("/api/v1/exams/{id}/copies", { ...byId(id), body: { id: crypto.randomUUID(), ...(variant && { variant }) } }));

function Opened({ id }: { id: string }) {
  const { t } = useI18n();
  const { data, error, reload } = useLoad(id, () => store.get(id));
  if (!data) return error ? <Problem error={error} retry={reload} /> : <Skeleton kind="schedule-page" label={t("studio.loadingExam")} />;
  return <Editor exam={data} />;
}

function Editor({ exam }: { exam: Exam }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const router = useRouter();
  const editor = useDocument(exam, store);
  const { error, problem } = editor;
  const stale = error?.code === "VERSION_CONFLICT";
  return (
    <>
      {error && (
        <p role="alert" className="field-error">
          {errorText(error)}{" "}
          <button type="button" className="text-button" onClick={stale ? editor.reload : editor.flush}>
            {t(stale ? "studio.loadLatest" : "studio.retrySave")}
          </button>
        </p>
      )}
      {problem && !error && (
        <p role="alert" className="field-error">
          {errorText(problem)}
        </p>
      )}
      <ExamPaper
        {...editor}
        exam={editor.document}
        onBack={async () => {
          if (await editor.flush()) router.push("/ujian");
        }}
        onRemedial={async () => {
          const { id } = await copy(exam.id, "remedial");
          router.push(`/ujian?hasil=${id}`);
        }}
      />
    </>
  );
}
