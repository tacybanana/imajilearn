"use client";

import { Confirm, useErrorText, useI18n } from "@imajilearn/ui";
import {
  ArrowLeftIcon,
  CopyIcon,
  ListChecksIcon,
  LoaderCircleIcon,
  PlusIcon,
  PrinterIcon,
  RefreshCwIcon,
  SaveIcon,
  SparklesIcon,
  SquareIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Mascot } from "../../mascot";
import { useNotify } from "../../notify";
import type { useDocument } from "../documents/use-document";
import { dimensionNames, limits, problemOf, type Body, type Content, type Paper, type Plan } from "./plan";
import { AttachmentFields, PickList, TermFields, TimeFields } from "./plan-fields";
import { PlanStatus } from "./plan-status";

type Props = {
  editor: ReturnType<typeof useDocument<Plan>>;
  worksheets: Paper[];
  exams: Paper[];
  onBack: () => void;
  onDuplicate: () => Promise<void>;
  onDelete: () => void;
};

export function PlanEditor({ editor, worksheets, exams, onBack, onDuplicate, onDelete }: Props) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const notify = useNotify();
  const { document: plan, saved, saving, generating, error, problem } = editor;
  const { body, title } = plan;
  const { content } = body;
  const [asking, setAsking] = useState<"back" | "duplicate" | "regenerate">();
  const [refused, setRefused] = useState("");
  const locked = saving || generating;

  const wasGenerating = useRef(generating);
  const finished = plan.status === "ready" && !plan.problem;
  useEffect(() => {
    if (wasGenerating.current && !generating && finished) notify(t("studio.lessonReady"));
    wasGenerating.current = generating;
  }, [generating, finished, notify, t]);

  const edit = (patch: Partial<Plan>) => {
    setRefused("");
    editor.edit({ ...plan, ...patch });
  };
  const change = (patch: Partial<Body>) => edit({ body: { ...body, ...patch } });
  const save = async () => {
    const wrong = title.trim() ? problemOf(body) : "studio.lessonTitleRequired";
    setRefused(wrong && t(wrong));
    if (!wrong && (await editor.flush())) notify(t("studio.lessonSaved"));
  };
  const actions = { back: onBack, duplicate: onDuplicate, regenerate: editor.generate };
  const ask = (action: keyof typeof actions, first: boolean) => (first ? setAsking(action) : void actions[action]());
  const stale = error?.code === "VERSION_CONFLICT";
  return (
    <section className="lp-editor" aria-labelledby="lp-editor-title">
      <div className="lp-toolbar">
        <button type="button" className="text-button" disabled={locked} onClick={() => ask("back", !saved)}>
          <ArrowLeftIcon size={18} aria-hidden />
          {t("studio.allLessonPlans")}
        </button>
        <span className="lp-spacer" />
        <PlanStatus plan={plan} />
        {content && (
          <a
            className="btn"
            aria-disabled={!saved}
            href={saved ? `/cetak/modul-ajar?id=${plan.id}` : undefined}
            target="_blank"
            rel="noopener noreferrer"
            title={saved ? undefined : t("studio.saveBeforePrinting")}
          >
            <PrinterIcon size={18} aria-hidden />
            {t("studio.printLessonA4")}
          </a>
        )}
        <button type="button" className="btn" disabled={locked} onClick={() => ask("duplicate", !saved)}>
          <CopyIcon size={18} aria-hidden />
          {t("studio.duplicate")}
        </button>
        <button type="button" className="lp-delete" disabled={locked} onClick={onDelete}>
          <Trash2Icon size={18} aria-hidden />
          {t("studio.delete")}
        </button>
        <button type="button" className="btn btn-primary" disabled={locked || saved} onClick={save}>
          <SaveIcon size={18} aria-hidden />
          {t(saving ? "studio.saving" : "studio.save")}
        </button>
      </div>
      <h1 id="lp-editor-title">{title}</h1>
      {stale ? (
        <div role="alert" className="lp-section">
          <p className="lp-error">{t("studio.lessonConflict")}</p>
          <div>
            <button type="button" className="btn" disabled={saving} onClick={editor.reload}>
              <RefreshCwIcon size={18} aria-hidden />
              {t("studio.loadLatest")}
            </button>
          </div>
        </div>
      ) : (
        (refused || error || problem) && (
          <p className="lp-error" role="alert">
            {refused || errorText((error ?? problem)!)}
          </p>
        )
      )}
      <div className="lp-section">
        <h2>{t("studio.identity")}</h2>
        <Line label={t("studio.title")} value={title} max={120} disabled={locked} onChange={(title) => edit({ title })} />
        <Line label={t("studio.subject")} value={plan.subject} max={100} disabled={locked} onChange={(subject) => edit({ subject })} />
        {content && <Line label={t("studio.topic")} value={content.topic} max={limits.topic} disabled={locked} onChange={(topic) => change({ content: { ...content, topic } })} />}
        <TermFields grade={plan.grade} semester={body.semester} disabled={locked} onGrade={(grade) => edit({ grade })} onSemester={(semester) => change({ semester })} />
        <TimeFields value={body} disabled={locked} onChange={change} />
        <AttachmentFields value={body.attachments} worksheets={worksheets} exams={exams} disabled={locked} onChange={(attachments) => change({ attachments })} />
      </div>
      {generating && (
        <div className="lp-progress" role="status">
          <LoaderCircleIcon size={20} aria-hidden />
          <span>{t(plan.waiting ? "studio.waitingForAi" : "studio.generatingLesson")}</span>
          <button type="button" className="btn" onClick={editor.stop}>
            <SquareIcon size={16} aria-hidden />
            {t("studio.stop")}
          </button>
        </div>
      )}
      {content ? (
        <>
          <div className="lp-toolbar">
            <button type="button" className="btn" disabled={locked || !saved} onClick={() => setAsking("regenerate")}>
              <RefreshCwIcon size={18} aria-hidden />
              {t("studio.regenerate")}
            </button>
            {!saved && <span>{t("studio.saveBeforeRegenerating")}</span>}
          </div>
          <ContentFields content={content} disabled={locked} onChange={(patch) => change({ content: { ...content, ...patch } })} />
        </>
      ) : (
        <div>
          <button type="button" className="btn btn-primary" disabled={locked || !saved} onClick={editor.generate}>
            <SparklesIcon size={18} aria-hidden />
            {t("studio.generateLessonContent")}
          </button>
          {!saved && <p>{t("studio.saveLessonDetailsFirst")}</p>}
        </div>
      )}
      {asking && (
        <Confirm
          art={<Mascot kind="eraser" mood="think" />}
          title={t(`studio.planQuestions.${asking}`)}
          body={<p>{t(`studio.planAnswers.${asking}`)}</p>}
          action={t(asking === "back" ? "studio.leave" : asking === "duplicate" ? "studio.duplicate" : "studio.regenerate")}
          onClose={() => setAsking(undefined)}
          onConfirm={async () => {
            await actions[asking]();
          }}
        />
      )}
    </section>
  );
}

type ContentProps = { content: Content; disabled: boolean; onChange: (patch: Partial<Content>) => void };

function ContentFields({ content, disabled, onChange }: ContentProps) {
  const { t } = useI18n();
  const area = (field: "outcome" | "formative" | "summative" | "rubric" | "reflection" | "notes", label: string, max: number, rows = 3) => (
    <Area label={t(label)} value={content[field]} max={max} rows={rows} disabled={disabled} onChange={(value) => onChange({ [field]: value })} />
  );
  const list = (field: "objectives" | "questions" | "opening" | "support" | "regular" | "enrichment" | "closing", label: string, limit: Limit) => (
    <TextList label={label} items={content[field]} limit={limit} disabled={disabled} onChange={(value) => onChange({ [field]: value })} />
  );
  return (
    <>
      <Part title={t("studio.learningOutcome")}>{area("outcome", "studio.learningOutcome", limits.outcome, 5)}</Part>
      <Part title={t("studio.learningObjective")}>{list("objectives", t("studio.learningObjective"), limits.objectives)}</Part>
      <Part title={t("studio.guidingQuestion")}>{list("questions", t("studio.guidingQuestion"), limits.questions)}</Part>
      <fieldset className="lp-section" disabled={disabled}>
        <legend>
          <strong>{t("studio.profileDimensions")}</strong> ({content.dimensions.length} / {limits.dimensions})
        </legend>
        <PickList options={Object.entries(dimensionNames)} value={content.dimensions} limit={limits.dimensions} onChange={(dimensions) => onChange({ dimensions })} />
      </fieldset>
      <Part
        title={
          <>
            <ListChecksIcon size={20} aria-hidden />
            {t("studio.lessonSteps")}
          </>
        }
      >
        {list("opening", t("studio.opening"), limits.steps)}
        <h3>{t("studio.differentiatedCore")}</h3>
        <div className="lp-lanes">
          {(["support", "regular", "enrichment"] as const).map((lane) => (
            <div className="lp-lane" key={lane}>
              {list(lane, t("studio.coreLessonLane", { lane: t(`studio.planLanes.${lane}`) }), limits.steps)}
            </div>
          ))}
        </div>
        {list("closing", t("studio.closing"), limits.steps)}
      </Part>
      <Part title={t("studio.assessmentPlan")}>
        {area("formative", "studio.formativeAssessment", limits.assessment)}
        {area("summative", "studio.summativeAssessment", limits.assessment)}
        {area("rubric", "studio.rubricSummary", limits.rubric)}
      </Part>
      <Part title={t("studio.reflectionAndNotes")}>
        {area("reflection", "studio.reflection", limits.reflection)}
        {area("notes", "studio.teacherNotes", limits.notes)}
      </Part>
    </>
  );
}

function Part({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="lp-section">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

type FieldProps = { label: string; value: string; max: number; disabled: boolean; onChange: (value: string) => void };

function Line({ label, value, max, disabled, onChange }: FieldProps) {
  const id = useId();
  return (
    <div className="lkpd-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} maxLength={max} disabled={disabled} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function Area({ label, value, max, rows, disabled, onChange }: FieldProps & { rows: number }) {
  const id = useId();
  return (
    <div className="lkpd-field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} maxLength={max} disabled={disabled} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

type Limit = { min: number; max: number; length: number };
type ListProps = { label: string; items: string[]; limit: Limit; disabled: boolean; onChange: (items: string[]) => void };

function TextList({ label, items, limit, disabled, onChange }: ListProps) {
  const { t } = useI18n();
  return (
    <div className="lkpd-field" role="group" aria-label={label}>
      <span>
        <strong>{label}</strong> ({items.length} / {limit.max})
      </span>
      {items.map((item, index) => (
        <div className="lp-row" key={index}>
          <textarea
            aria-label={`${label} ${index + 1}`}
            maxLength={limit.length}
            disabled={disabled}
            value={item}
            onChange={(event) => onChange(items.map((old, i) => (i === index ? event.target.value : old)))}
          />
          <button
            type="button"
            className="icon-btn danger"
            aria-label={t("studio.deleteNumbered", { label: label.toLowerCase(), count: index + 1 })}
            title={t("studio.delete")}
            disabled={disabled || items.length <= limit.min}
            onClick={() => onChange(items.filter((_, i) => i !== index))}
          >
            <XIcon size={18} aria-hidden />
          </button>
        </div>
      ))}
      <div>
        <button type="button" className="btn" disabled={disabled || items.length >= limit.max} onClick={() => onChange([...items, ""])}>
          <PlusIcon size={18} aria-hidden />
          {t("studio.add")} {label.toLowerCase()}
        </button>
      </div>
    </div>
  );
}
