"use client";

import { api, call } from "@imajilearn/api-client";
import { useI18n, useLoad } from "@imajilearn/ui";
import { ArrowLeftIcon, BookOpenCheckIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { loadSubjects, Problem } from "../../classwork/shell";
import { Skeleton } from "../../skeleton";
import { DocumentLibrary, useDocumentActions } from "../documents/library";
import { useDocument, type DocumentInfo, type Store } from "../documents/use-document";
import { loadMaterials } from "../load";
import "../studio.css";
import "../worksheets/worksheets.css";
import { phaseOf, type Paper, type Plan } from "./plan";
import { PlanConfig } from "./plan-config";
import { PlanEditor } from "./plan-editor";
import { PlanStatus } from "./plan-status";
import "./plans.css";

const byId = (id: string) => ({ params: { path: { id } } });

export const loadPlan = (id: string) => call(api.GET("/api/v1/lesson-plans/{id}", byId(id)));

const store: Store<Plan> = {
  get: loadPlan,
  save: ({ id, version, title, subject, grade, body }) => call(api.PUT("/api/v1/lesson-plans/{id}", { ...byId(id), body: { version, title, subject, grade, body } })),
  generate: ({ id, version }) => call(api.POST("/api/v1/lesson-plans/{id}/generation", { ...byId(id), body: { version } })),
  stop: (id) => call(api.DELETE("/api/v1/lesson-plans/{id}/generation", byId(id))),
};

const loadPapers = () =>
  Promise.all([call(api.GET("/api/v1/worksheets")), call(api.GET("/api/v1/exams"))]).then(([worksheets, exams]) => ({ worksheets: worksheets.items, exams: exams.items }));
const loadHome = () =>
  Promise.all([loadMaterials(), loadSubjects(), loadPapers(), call(api.GET("/api/v1/lesson-plans"))]).then(([materials, subjects, papers, { items, limit }]) => ({
    materials,
    subjects,
    ...papers,
    plans: items,
    limit,
  }));

const actions = {
  copy: (id: string, newId: string) => call(api.POST("/api/v1/lesson-plans/{id}/copies", { ...byId(id), body: { id: newId } })),
  remove: (id: string, version: number) => call(api.DELETE("/api/v1/lesson-plans/{id}", { params: { path: { id }, query: { version } } })),
  texts: { copied: "studio.lessonDuplicated", deleted: "studio.lessonDeleted", consequence: "studio.lessonDeleteConsequence", remove: "studio.deleteLessonPlan" },
};

export function PlanStudio() {
  const { t } = useI18n();
  const id = useSearchParams().get("hasil");
  return (
    <main id="main" className="media-studio material-page lkpd-studio-page lesson-plan-page">
      <header className="media-studio-header">
        <Link className="material-return" href="/buat-media">
          <ArrowLeftIcon size={18} aria-hidden />
          {t("studio.createMedia")}
        </Link>
        <div>
          <BookOpenCheckIcon size={28} aria-hidden />
          <h1>{t("studio.lessonPlan")}</h1>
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
  const { data, error, reload } = useLoad("lesson-plans", loadHome);
  if (!data) return error ? <Problem error={error} retry={reload} /> : <Skeleton kind="schedule-page" label={t("studio.loadingLessonStudio")} />;
  const { plans, limit, ...choices } = data;
  const materialId = search.get("materi");
  const open = ({ id }: { id: string }) => router.push(`/modul-ajar?hasil=${id}`);
  if (search.has("create") || materialId) {
    const from = data.materials.find(({ id, archived }) => id === materialId && !archived);
    return (
      <PlanConfig {...choices} used={plans.length} limit={limit} from={from} onCancel={plans.length || from ? () => router.push("/modul-ajar") : undefined} onCreated={open} />
    );
  }
  return (
    <>
      <DocumentLibrary
        documents={plans}
        limit={limit}
        Icon={BookOpenCheckIcon}
        facts={(plan) => <Facts plan={plan} />}
        texts={{
          title: "studio.lessonCollection",
          create: "studio.createLessonPlan",
          search: "studio.searchLessonPlans",
          first: "studio.firstLessonPlan",
          none: "studio.noLessonPlans",
          noMatch: "studio.noMatchingLessonPlans",
        }}
        onNew={() => router.push("/modul-ajar?create=1")}
        onOpen={(id) => open({ id })}
        onCopy={async (plan) => {
          if (await copy(plan)) reload();
        }}
        onDelete={remove}
      />
      {question(reload)}
    </>
  );
}

function Facts({ plan }: { plan: DocumentInfo }) {
  const { t } = useI18n();
  return (
    <>
      <span>
        {t("studio.grade")} {plan.grade} {t("studio.phaseDot")} {phaseOf(plan.grade)}
      </span>
      {plan.subject && <span>{plan.subject}</span>}
      <span>
        {t("studio.semester")} {plan.variety}
      </span>
      <PlanStatus plan={plan} />
    </>
  );
}

function Opened({ id }: { id: string }) {
  const { t } = useI18n();
  const { data, error, reload } = useLoad(id, () => Promise.all([loadPlan(id), loadPapers()]).then(([plan, papers]) => ({ plan, papers })));
  if (!data) return error ? <Problem error={error} retry={reload} /> : <Skeleton kind="schedule-page" label={t("studio.loadingLessonStudio")} />;
  return <Editor plan={data.plan} {...data.papers} />;
}

function Editor({ plan, worksheets, exams }: { plan: Plan; worksheets: Paper[]; exams: Paper[] }) {
  const router = useRouter();
  const { copy, remove, question } = useDocumentActions(actions);
  const editor = useDocument(plan, store, { manual: true });
  const leave = () => {
    editor.discard();
    router.push("/modul-ajar");
  };
  return (
    <>
      <PlanEditor
        editor={editor}
        worksheets={worksheets}
        exams={exams}
        onBack={leave}
        onDuplicate={async () => {
          const made = await copy(editor.document);
          if (!made) return;
          editor.discard();
          router.push(`/modul-ajar?hasil=${made.id}`);
        }}
        onDelete={() => remove(editor.document)}
      />
      {question(leave)}
    </>
  );
}
