"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { SelectField, useI18n, useLoad } from "@imajilearn/ui";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import type { LogDraft } from "./teaching-log";

type DocumentInfo = Schemas["DocumentInfo"];
export type SourceKind = "exam" | "worksheet";

const loadExams = () => call(api.GET("/api/v1/exams")).then(({ items }) => items);
const loadWorksheets = () => call(api.GET("/api/v1/worksheets")).then(({ items }) => items);
/** Everything a teacher can point a lesson or an assignment at. */
export const loadSources = () =>
  Promise.all([call(api.GET("/api/v1/materials")).then(({ items }) => items.filter(({ archived }) => !archived)), loadWorksheets(), loadExams()]).then(
    ([materials, worksheets, exams]) => ({
      materials,
      worksheets,
      exams,
    }),
  );

export const sourceHref = (kind: SourceKind, id: string) => `/${kind === "exam" ? "ujian" : "lkpd"}?hasil=${id}`;

/** The topic most questions share, as a first proposal for the learning objective. */
function commonTopic(questions: Schemas["ExamQuestion"][]) {
  const counts = new Map<string, number>();
  for (const { topic, outcome } of questions) {
    const label = topic.trim() || outcome.trim();
    if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

export type Proposal = { title: string; objective?: string; maxScore?: number };
type PickerProps = { kind?: SourceKind; id?: string; onChange: (kind?: SourceKind, id?: string) => void; onPropose: (proposal: Proposal) => void };

/** Links a score column to the exam or worksheet behind it, and proposes texts from there. */
export function SourcePicker({ kind, id = "", onChange, onPropose }: PickerProps) {
  const { t } = useI18n();
  const [shown, setShown] = useState(kind);
  const propose = async (item: DocumentInfo) => {
    if (shown === "worksheet") return onPropose({ title: item.title });
    // The proposal is a convenience. Without it the teacher types these fields.
    const exam = await call(api.GET("/api/v1/exams/{id}", { params: { path: { id: item.id } } })).catch(() => undefined);
    if (!exam) return;
    const { questions } = exam.body;
    onPropose({ title: exam.title, objective: commonTopic(questions), maxScore: questions.reduce((sum, { score }) => sum + score, 0) });
  };
  return (
    <>
      <SelectField
        label={t("class.sourceDocumentOptional")}
        value={shown ?? ""}
        onChange={(event) => {
          setShown((event.target.value || undefined) as SourceKind | undefined);
          onChange();
        }}
      >
        <option value="">{t("class.noLinkedDocument")}</option>
        <option value="exam">{t("class.linkToQuestionsExamsUjian")}</option>
        <option value="worksheet">{t("class.linkToStudentWorksheetLkpdLkpd")}</option>
      </SelectField>
      {shown && <DocumentSelect key={shown} kind={shown} id={id} onChange={(id) => onChange(id ? shown : undefined, id)} onPick={propose} />}
    </>
  );
}

type SelectProps = { kind: SourceKind; id: string; onChange: (id?: string) => void; onPick: (item: DocumentInfo) => void };

function DocumentSelect({ kind, id, onChange, onPick }: SelectProps) {
  const { t } = useI18n();
  const { data, loading, error } = useLoad(kind, kind === "exam" ? loadExams : loadWorksheets);
  const label = t(kind === "exam" ? "class.selectExam" : "class.selectStudentWorksheetLkpd");
  return (
    <SelectField
      label={label}
      value={id}
      error={error?.message}
      onChange={(event) => {
        const item = data?.find((item) => item.id === event.target.value);
        onChange(item?.id);
        if (item) onPick(item);
      }}
    >
      <option value="">{loading ? t("class.loadingLinks") : label}</option>
      {data?.map((item) => (
        <option key={item.id} value={item.id}>
          {kind === "worksheet" && item.subject ? `${item.title} (${item.subject})` : item.title}
        </option>
      ))}
    </SelectField>
  );
}

type LinksProps = { draft: LogDraft; subject: string; subjectId: string; disabled: boolean; onChange: (draft: LogDraft) => void };

/** What was used in a lesson: a material, a worksheet and an exam. The lists load once someone opens this part. */
export function LessonLinks(props: LinksProps) {
  const { t } = useI18n();
  const { materialId, worksheetId, examId } = props.draft;
  const [open, setOpen] = useState(Boolean(materialId || worksheetId || examId));
  return (
    <>
      <button type="button" className="toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ChevronDownIcon size={18} className={open ? "is-open" : undefined} aria-hidden />
        {t("class.linkLearningMaterialsAStudentWorksheetLkpd")}
      </button>
      {open && <LinkFields {...props} />}
    </>
  );
}

function LinkFields({ draft, subject, subjectId, disabled, onChange }: LinksProps) {
  const { t } = useI18n();
  const { data, loading } = useLoad("lesson-links", loadSources);
  // Items of the same subject come alone when there are any.
  const near = <T,>(items: T[] = [], fits: (item: T) => boolean) => (items.some(fits) ? items.filter(fits) : items);
  const field = (name: "materialId" | "worksheetId" | "examId", label: string, items: { id: string; title: string }[]) => {
    const value = draft[name] ?? "";
    return (
      <SelectField label={t(label)} value={value} disabled={disabled} onChange={(event) => onChange({ ...draft, [name]: event.target.value || null })}>
        <option value="">{t(loading ? "class.loadingLinks" : "class.noLink")}</option>
        {value && !items.some(({ id }) => id === value) && <option value={value}>{t("class.savedLinkMissingFromTheList")}</option>}
        {items.map(({ id, title }) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </SelectField>
    );
  };
  return (
    <div className="lesson-links">
      {field(
        "materialId",
        "class.learningMaterials",
        near(data?.materials, (item) => item.subjectId === subjectId),
      )}
      {field(
        "worksheetId",
        "class.studentWorksheetLkpd",
        near(data?.worksheets, (item) => item.subject === subject),
      )}
      {field("examId", "class.examPaper", data?.exams ?? [])}
    </div>
  );
}
