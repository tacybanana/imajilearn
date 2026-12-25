"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { useAction, useErrorText, useI18n } from "@imajilearn/ui";
import { ArrowRightIcon, CheckIcon, FileTextIcon, SearchIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { isPdf, SectionDialog, useScopeText, type Material } from "../documents/sources";
import { forms, paperNames } from "./exam";

type Body = Schemas["Exam"];
type Props = { materials: Material[]; subjects: Schemas["Subject"][]; onCreated: (id: string) => void };

const noHeader = { school: "", district: "", subject: "", grade: "", semester: "", minutes: "" };

export function ExamConfig({ materials, subjects, onCreated }: Props) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const { run, busy, error } = useAction();
  const search = useSearchParams();
  const wanted = (name: string, allowed: string[], fallback: string) => (allowed.includes(search.get(name) ?? "") ? search.get(name)! : fallback);
  // The same number goes out again after a failed request, so a retry never makes a second paper.
  const [id] = useState(() => crypto.randomUUID());
  const [type, setType] = useState(() => wanted("type", Object.keys(paperNames), "daily"));
  const [grade, setGrade] = useState(() => wanted("grade", ["1", "2", "3", "4", "5", "6"], "4"));
  const [semester, setSemester] = useState(() => wanted("semester", ["1", "2"], "1"));
  const [typedSubject, setSubject] = useState(() => search.get("subject")?.trim().slice(0, 100) || undefined);
  const [minutes, setMinutes] = useState("60");
  const [difficulty, setDifficulty] = useState("mixed");
  const [counts, setCounts] = useState({ multipleChoice: "5", shortAnswer: "3", essay: "2" });
  const [summary, setSummary] = useState("");
  /** Chosen materials with their pages. */
  const [chosen, setChosen] = useState<Record<string, number[]>>({});
  const [choosing, setChoosing] = useState<Material>();
  const [problem, setProblem] = useState<string>();
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (problem) alert.current?.focus();
  }, [problem]);

  const selected = materials.filter(({ id }) => chosen[id]);
  const [first] = selected;
  const shared = first?.subjectId && selected.every(({ subjectId }) => subjectId === first.subjectId) ? subjects.find(({ id }) => id === first.subjectId) : undefined;
  const subject = typedSubject ?? shared?.name ?? "";

  const create = () => {
    const total = Object.values(counts).reduce((sum, count) => sum + Number(count), 0);
    const missing =
      !selected.length && !summary.trim()
        ? "studio.examValidationSource"
        : !subject.trim()
          ? "studio.examValidationSubject"
          : total < 1 || total > 80
            ? "studio.examValidationTotal"
            : undefined;
    setProblem(missing);
    if (missing) return;
    void run(async () => {
      const [multipleChoice, shortAnswer, essay] = forms.map((form) => Number(counts[form])) as [number, number, number];
      const body: Body = {
        type: type as Body["type"],
        semester: Number(semester) as Body["semester"],
        minutes: Number(minutes),
        difficulty: difficulty as Body["difficulty"],
        counts: { multipleChoice, shortAnswer, essay },
        summary,
        header: noHeader,
        questions: [],
      };
      const sources = selected.map(({ id }) => ({ materialId: id, pages: chosen[id]! }));
      onCreated((await call(api.POST("/api/v1/exams", { body: { id, title: "", subject, grade: Number(grade), sources, body } }))).id);
    });
  };
  const toggle = (material: Material) => {
    setProblem(undefined);
    if (chosen[material.id]) {
      const rest = { ...chosen };
      delete rest[material.id];
      setChosen(rest);
    } else if (isPdf(material)) setChoosing(material);
    else if (material.problem) setProblem("studio.unreadableMaterial");
    else setChosen({ ...chosen, [material.id]: [] });
  };
  return (
    <form
      className="exam-config"
      onSubmit={(event) => {
        event.preventDefault();
        create();
      }}
    >
      <section className="exam-sources" aria-labelledby="exam-sources-title">
        <Sources materials={materials} subjects={subjects} chosen={chosen} onToggle={toggle} onSet={setChosen} onScope={setChoosing} />
        <div className="exam-field exam-summary">
          <label htmlFor="exam-summary">{t("studio.materialSummary")}</label>
          <textarea
            id="exam-summary"
            rows={6}
            maxLength={20000}
            placeholder={t("studio.examSummaryPlaceholder")}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
          />
        </div>
      </section>
      <section className="exam-options" aria-labelledby="exam-options-title">
        <h2 id="exam-options-title">{t("studio.examSettings")}</h2>
        <Select id="exam-type" label={t("studio.examType")} value={type} onChange={setType} options={Object.keys(paperNames).map((id) => [id, t(`studio.examTypes.${id}`)])} />
        <Field id="exam-subject" label={t("studio.subject")}>
          <input id="exam-subject" required maxLength={100} value={subject} onChange={(event) => setSubject(event.target.value)} />
        </Field>
        <div className="exam-field-pair">
          <Select
            id="exam-grade"
            label={t("studio.grade")}
            value={grade}
            onChange={setGrade}
            options={["1", "2", "3", "4", "5", "6"].map((count) => [count, t("studio.gradeNumber", { count })])}
          />
          <Select
            id="exam-semester"
            label={t("studio.semester")}
            value={semester}
            onChange={setSemester}
            options={[
              ["1", t("studio.firstSemester")],
              ["2", t("studio.secondSemester")],
            ]}
          />
        </div>
        <Field id="exam-minutes" label={t("studio.durationMinutes")}>
          <input id="exam-minutes" type="number" min={10} max={240} required value={minutes} onChange={(event) => setMinutes(event.target.value)} />
        </Field>
        <fieldset className="exam-counts">
          <legend>{t("studio.questionCount")}</legend>
          <div>
            {forms.map((form) => (
              <Field key={form} id={`exam-count-${form}`} label={t(`studio.questionForms.${form}`)}>
                <input
                  id={`exam-count-${form}`}
                  type="number"
                  min={0}
                  max={50}
                  required
                  value={counts[form]}
                  onChange={(event) => setCounts({ ...counts, [form]: event.target.value })}
                />
              </Field>
            ))}
          </div>
        </fieldset>
        <Select
          id="exam-difficulty"
          label={t("studio.difficulty")}
          value={difficulty}
          onChange={setDifficulty}
          options={["easy", "medium", "hard", "mixed"].map((id) => [id, t(`studio.difficulties.${id}`)])}
        />
        {(problem || error) && (
          <p ref={alert} role="alert" tabIndex={-1} className="field-error">
            {problem ? t(problem) : errorText(error!)}
          </p>
        )}
        <button className="btn btn-primary exam-create" disabled={busy}>
          {t(busy ? "studio.preparing" : "studio.prepareExam")}
          <ArrowRightIcon size={20} aria-hidden />
        </button>
      </section>
      {choosing && (
        <SectionDialog
          title={t("studio.examSection")}
          material={choosing}
          pages={chosen[choosing.id]}
          onChoose={(pages) => setChosen({ ...chosen, [choosing.id]: pages })}
          onClose={() => setChoosing(undefined)}
        />
      )}
    </form>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="exam-field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

function Select({ id, label, value, onChange, options }: { id: string; label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  return (
    <Field id={id} label={label}>
      <select id={id} className="input" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </Field>
  );
}

type SourcesProps = {
  materials: Material[];
  subjects: Schemas["Subject"][];
  chosen: Record<string, number[]>;
  onToggle: (material: Material) => void;
  onSet: (chosen: Record<string, number[]>) => void;
  onScope: (material: Material) => void;
};

function Sources({ materials, subjects, chosen, onToggle, onSet, onScope }: SourcesProps) {
  const { t } = useI18n();
  const scope = useScopeText();
  const [folder, setFolder] = useState("all");
  const [query, setQuery] = useState("");
  const active = materials.filter(({ archived }) => !archived);
  const shown = active.filter(({ title, subjectId }) => (folder === "all" || (subjectId ?? "none") === folder) && title.toLowerCase().includes(query.trim().toLowerCase()));
  const all = shown.length > 0 && shown.every(({ id }) => chosen[id]);
  const toggleAll = () => {
    const next = { ...chosen };
    for (const { id } of shown) {
      if (all) delete next[id];
      else next[id] ??= [];
    }
    onSet(next);
  };
  return (
    <>
      <div className="exam-section-heading">
        <h2 id="exam-sources-title">{t("studio.materials")}</h2>
        {active.length > 1 && shown.every(({ problem }) => !problem) && (
          <button type="button" className="text-button" disabled={!shown.length} onClick={toggleAll}>
            {t(all ? "studio.deselectAll" : "studio.selectAll")}
          </button>
        )}
      </div>
      <div className="exam-source-tools">
        <div className="exam-source-filter">
          <select className="input" aria-label={t("studio.filterExamSubject")} value={folder} onChange={(event) => setFolder(event.target.value)}>
            <option value="all">{t("studio.allSubjects")}</option>
            <option value="none">{t("studio.noSubject")}</option>
            {subjects.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        {active.length > 5 && (
          <label className="exam-source-search">
            <SearchIcon size={18} aria-hidden />
            <input
              type="search"
              aria-label={t("studio.searchMaterials")}
              placeholder={t("studio.searchMaterials")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        )}
      </div>
      {active.length === 0 ? (
        <div className="exam-empty-sources">
          <FileTextIcon size={28} aria-hidden />
          <p>{t("studio.noMaterialsWriteSummary")}</p>
        </div>
      ) : (
        <div className="exam-source-list">
          {shown.map((material) => (
            <div className="exam-source-entry" key={material.id}>
              <label className="exam-source">
                <input type="checkbox" checked={Boolean(chosen[material.id])} onChange={() => onToggle(material)} />
                <FileTextIcon size={23} aria-hidden />
                <span>{material.title}</span>
                <CheckIcon className="exam-source-check" size={18} aria-hidden />
              </label>
              {chosen[material.id] && isPdf(material) && (
                <button type="button" className="exam-source-scope" onClick={() => onScope(material)}>
                  {scope(chosen[material.id])} {t("studio.changeSection")}
                </button>
              )}
            </div>
          ))}
          {!shown.length && <p className="exam-empty-search">{t("studio.noMatchingMaterials")}</p>}
        </div>
      )}
    </>
  );
}
