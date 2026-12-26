"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { useAction, useErrorText, useI18n } from "@imajilearn/ui";
import { ArrowLeftIcon, SparklesIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SourceForm, useSource } from "../documents/source-form";
import type { Material } from "../documents/sources";
import type { DocumentInfo } from "../documents/use-document";
import { problemOf, type Body, type Plan } from "./plan";
import { AttachmentFields, TermFields, TimeFields } from "./plan-fields";

type Props = {
  materials: Material[];
  subjects: Schemas["Subject"][];
  worksheets: DocumentInfo[];
  exams: DocumentInfo[];
  used: number;
  limit: number;
  /** The material someone came from. */
  from?: Material;
  onCancel?: () => void;
  onCreated: (plan: Plan) => void;
};

export function PlanConfig({ materials, subjects, worksheets, exams, used, limit, from, onCancel, onCreated }: Props) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const { run, busy, error } = useAction();
  // The same number goes out again after a failed request, so a retry never makes a second plan.
  const [id] = useState(() => crypto.randomUUID());
  const source = useSource(subjects, from);
  const [title, setTitle] = useState("");
  const [typedSubject, setSubject] = useState<string>();
  const [grade, setGrade] = useState(4);
  const [body, setBody] = useState<Body>(() => ({
    semester: new Date().getMonth() >= 6 ? 1 : 2,
    periods: 2,
    minutes: 35,
    meetings: 1,
    attachments: [],
    year: 0,
    school: "",
    teacher: "",
  }));
  const [problem, setProblem] = useState("");
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (problem) alert.current?.focus();
  }, [problem]);
  const change = (patch: Partial<Body>) => setBody({ ...body, ...patch });
  const full = used >= limit;
  const subject = typedSubject ?? source.subject;
  const topic = source.topic || subject.trim();

  const create = () => {
    const timing = problemOf(body);
    const wrong = source.missing("studio.enterLessonSource") || (timing && t(timing));
    setProblem(wrong);
    if (wrong) return;
    void run(async () => {
      const made = await call(api.POST("/api/v1/lesson-plans", { body: { id, title, subject, grade, sources: source.request(), body } }));
      onCreated(await call(api.POST("/api/v1/lesson-plans/{id}/generation", { params: { path: { id } }, body: { version: made.version } })));
    });
  };
  return (
    <div className="lkpd-config-shell">
      <div className="lkpd-config-topbar">
        {onCancel ? (
          <button type="button" className="text-button" disabled={busy} onClick={onCancel}>
            <ArrowLeftIcon size={18} aria-hidden />
            {t("studio.allLessonPlans")}
          </button>
        ) : (
          <span />
        )}
        <span className={`lkpd-quota-pill${full ? " is-full" : ""}`}>
          {t("studio.quota")} {used} / {limit}
        </span>
      </div>
      <form
        className="lkpd-config-grid"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <section className="lkpd-config-section" aria-labelledby="lp-source-heading">
          <h2 id="lp-source-heading">{t("studio.lessonSourceStep")}</h2>
          <SourceForm
            source={source}
            materials={materials}
            subjects={subjects}
            busy={busy}
            onProblem={setProblem}
            texts={{ source: "studio.lessonSource", filter: "studio.filterMaterialSubject", section: "studio.lessonSourceSection", noMaterials: "studio.noMaterialsUseManual" }}
          />
        </section>
        <section className="lkpd-config-section lkpd-config-options" aria-labelledby="lp-options-heading">
          <h2 id="lp-options-heading">{t("studio.lessonSettingsStep")}</h2>
          <div className="lkpd-field">
            <label htmlFor="lp-title">{t("studio.optionalTitle")}</label>
            <input id="lp-title" maxLength={120} value={title} placeholder={topic ? `Modul Ajar · ${topic}` : "Modul Ajar"} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div className="lkpd-field">
            <label htmlFor="lp-subject">{t("studio.subject")}</label>
            <input id="lp-subject" maxLength={100} value={subject} onChange={(event) => setSubject(event.target.value)} />
          </div>
          <TermFields grade={grade} semester={body.semester} onGrade={setGrade} onSemester={(semester) => change({ semester })} />
          <TimeFields value={body} onChange={change} />
          <AttachmentFields value={body.attachments} worksheets={worksheets} exams={exams} disabled={busy} onChange={(attachments) => change({ attachments })} />
          {(problem || error) && (
            <p ref={alert} className="field-error" role="alert" tabIndex={-1}>
              {problem || errorText(error!)}
            </p>
          )}
          <button className="btn btn-primary" disabled={busy || full}>
            <SparklesIcon size={18} aria-hidden />
            {t(busy ? "studio.saving" : "studio.createLessonPlan")}
          </button>
        </section>
      </form>
    </div>
  );
}
