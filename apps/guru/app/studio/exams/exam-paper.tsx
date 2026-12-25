"use client";

import { asApiError, useErrorText, useI18n } from "@imajilearn/ui";
import { ArrowLeftIcon, CopyIcon, FileTextIcon, KeyRoundIcon, PrinterIcon, TablePropertiesIcon } from "lucide-react";
import { startTransition, useState, ViewTransition, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ShareLink } from "../../classwork/share-link";
import { SubmitToSchool } from "../../classwork/submit-to-school";
import { useNotify } from "../../notify";
import { difficultyNames, formNames, forms, gradeOf, isBlank, isPrintable, letter, levelNames, numbered, paperNames, type Exam, type Part, type Question } from "./exam";

const parts = [
  { id: "questions", label: "studio.examPaper", Icon: FileTextIcon },
  { id: "blueprint", label: "studio.blueprint", Icon: TablePropertiesIcon },
  { id: "answers", label: "studio.keyAndScores", Icon: KeyRoundIcon },
] as const;

type Props = {
  exam: Exam;
  saved: boolean;
  generating: boolean;
  edit: (exam: Exam) => void;
  generate: () => void;
  stop: () => void;
  onBack: () => void;
  onRemedial: () => Promise<void>;
};
type Numbered = Question & { number: number };
type Change = (id: string, patch: Partial<Question>) => void;
type PartProps = { questions: Numbered[]; change: Change };

/** A paper with its blueprint and key. What is on screen is also what gets printed. */
export function ExamPaper({ exam, saved, generating, edit, generate, stop, onBack, onRemedial }: Props) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const notify = useNotify();
  const [part, setPart] = useState<Part>("questions");
  const { body } = exam;
  const questions = numbered(body.questions);
  const change: Change = (id, patch) =>
    edit({ ...exam, body: { ...body, questions: body.questions.map((question) => (question.id === id ? { ...question, ...patch } : question)) } });
  const show = (id: Part) => startTransition(() => setPart(id));

  const print = (id: Part) => {
    flushSync(() => setPart(id));
    if (!isPrintable(body, id)) return notify(t("studio.examPrintRequirements"), "error");
    if (id === "answers" && body.questions.every(({ score }) => score === 0)) return notify(t("studio.positiveTotalScore"), "error");
    window.print();
  };
  const move = (event: KeyboardEvent, index: number) => {
    const to = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: parts.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = parts[(to + parts.length) % parts.length]!;
    show(next.id);
    document.getElementById(`exam-tab-${next.id}`)?.focus();
  };
  return (
    <div className="exam-workspace">
      <div className="submit-school-row">
        {!body.questions.some(isBlank) && <SubmitToSchool key={exam.id} kind="EXAM" id={exam.id} title={exam.title} disabled={!saved || generating} />}
      </div>
      <div className="exam-editor-heading">
        <button type="button" className="text-button" onClick={onBack}>
          <ArrowLeftIcon size={20} aria-hidden />
          {t("studio.allExamPapers")}
        </button>
        <span role="status" className={saved ? "exam-save-status" : "field-error"}>
          {generating ? t("studio.examProgress", { count: exam.done, total: exam.total || body.questions.filter(isBlank).length }) : t(saved ? "studio.saved" : "studio.unsaved")}
        </span>
      </div>
      <div className="exam-viewer-title">
        <h1>{exam.title === `${paperNames[body.type]} · ${exam.subject}` ? paperNames[body.type] : exam.title}</h1>
        <div>
          {generating ? (
            <button type="button" className="btn" onClick={stop}>
              {t("studio.stop")}
            </button>
          ) : (
            body.questions.some(isBlank) && (
              <button type="button" className="btn" disabled={!saved} onClick={generate}>
                <FileTextIcon size={19} aria-hidden />
                {t("studio.autoFill")}
              </button>
            )
          )}
          {saved && !generating && <ShareLink source="EXAM" id={exam.id} size={18} />}
          {body.type !== "remedial" && (
            <button
              type="button"
              className="icon-btn"
              aria-label={t("studio.copyRemedial")}
              title={t("studio.copyRemedial")}
              disabled={!saved || generating}
              onClick={() => onRemedial().catch((error: unknown) => notify(errorText(asApiError(error)), "error"))}
            >
              <CopyIcon size={21} aria-hidden />
            </button>
          )}
        </div>
      </div>
      <div className="exam-print-actions" role="group" aria-label={t("studio.printDocument")}>
        {parts.map(({ id }) => (
          <button key={id} type="button" className="btn" disabled={generating} onClick={() => print(id)}>
            <PrinterIcon size={18} aria-hidden />
            {t(`studio.printExam.${id}`)}
          </button>
        ))}
      </div>
      <div className="exam-tabs" role="tablist" aria-label={t("studio.examDocument")}>
        {parts.map(({ id, label, Icon }, index) => (
          <button
            key={id}
            id={`exam-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={part === id}
            aria-controls="exam-document"
            tabIndex={part === id ? 0 : -1}
            onClick={() => show(id)}
            onKeyDown={(event) => move(event, index)}
          >
            <Icon size={19} aria-hidden />
            {t(label)}
          </button>
        ))}
      </div>
      <ViewTransition update="panel-swap" default="none">
        <section id="exam-document" className="exam-paper" role="tabpanel" aria-labelledby={`exam-tab-${part}`} tabIndex={0}>
          <fieldset className="exam-editor-fields" disabled={generating}>
            <Header exam={exam} edit={edit} />
            {part === "questions" ? (
              <Questions questions={questions} change={change} />
            ) : part === "blueprint" ? (
              <Blueprint questions={questions} change={change} />
            ) : (
              <Answers questions={questions} change={change} />
            )}
          </fieldset>
        </section>
      </ViewTransition>
    </div>
  );
}

type EditProps = { label: string; name?: string; value: string; onChange: (value: string) => void; placeholder?: string; visible?: boolean; className?: string; limit?: number };

/** Text that is typed on screen and flows like normal text on paper. */
function Edit({ label, name = label, value, onChange, placeholder, visible, className = "", limit = 12000 }: EditProps) {
  // Browsers without field-sizing need a height that fits about 65 letters per line.
  const rows = value.split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 65)), 0);
  return (
    <label className={`exam-edit ${className}`}>
      <span className={visible ? "exam-edit-label" : "sr-only"}>{label}</span>
      <textarea aria-label={name} rows={Math.min(20, rows)} maxLength={limit} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      <span className="exam-print-value">{value}</span>
    </label>
  );
}

function Header({ exam, edit }: Pick<Props, "exam" | "edit">) {
  const { t } = useI18n();
  const { header, type } = exam.body;
  const field = (key: keyof typeof header, limit: number) => ({
    value: header[key],
    limit,
    onChange: (value: string) => edit({ ...exam, body: { ...exam.body, header: { ...header, [key]: key === "minutes" ? value.replace(/\D/g, "") : value } } }),
  });
  return (
    <header className="exam-paper-header">
      <Edit label={t("studio.schoolName")} placeholder={t("studio.schoolName")} className="exam-school-name" {...field("school", 200)} />
      <Edit label={t("studio.district")} placeholder={t("studio.district")} {...field("district", 200)} />
      <h2>{paperNames[type]}</h2>
      <div className="exam-paper-meta">
        <Edit label={t("studio.subject")} placeholder={t("studio.subject")} visible {...field("subject", 100)} />
        <Edit label={t("studio.grade")} visible {...field("grade", 20)} />
        <Edit label={t("studio.semester")} visible {...field("semester", 20)} />
        <Edit label={t("studio.durationMinutes")} visible {...field("minutes", 3)} />
      </div>
    </header>
  );
}

/** Names a question for screen readers, such as "Uraian 2". */
function useQuestionName() {
  const { t } = useI18n();
  return ({ form, number }: Numbered) => `${t(`studio.questionForms.${form}`)} ${number}`;
}

function Questions({ questions, change }: PartProps) {
  const { t } = useI18n();
  const nameOf = useQuestionName();
  return (
    <>
      <div className="exam-student-identity">
        <span>
          Nama: <span className="exam-fill-line" />
        </span>
        <span>
          No. absen: <span className="exam-fill-line short" />
        </span>
      </div>
      {forms.map((form) => {
        const group = questions.filter((question) => question.form === form);
        if (!group.length) return null;
        return (
          <section className="exam-question-group" key={form}>
            <h3>{formNames[form]}</h3>
            {group.map((question) => (
              <div className="exam-question" key={question.id}>
                <span className="exam-question-number">{question.number}.</span>
                <div>
                  <Edit label={nameOf(question)} value={question.prompt} placeholder={t("studio.writeQuestion")} onChange={(prompt) => change(question.id, { prompt })} />
                  {form === "multipleChoice" ? (
                    <div className="exam-choices">
                      {question.options.map((option, index) => (
                        <div key={index}>
                          <span>{letter(index)}.</span>
                          <Edit
                            label={t("studio.choiceForQuestion", { question: nameOf(question), choice: letter(index) })}
                            value={option}
                            placeholder={t("studio.writeChoice")}
                            onChange={(value) => change(question.id, { options: question.options.map((old, at) => (at === index ? value : old)) })}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="exam-answer-space" aria-hidden>
                      <div className="exam-answer-line" />
                      {form === "essay" && <div className="exam-answer-line" />}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}

function Blueprint({ questions, change }: PartProps) {
  const { t } = useI18n();
  const nameOf = useQuestionName();
  return (
    <>
      <h3 className="exam-document-title">Kisi-kisi soal</h3>
      <div className="exam-table-scroll" role="region" aria-label={t("studio.blueprintTable")} tabIndex={0}>
        <table className="exam-blueprint">
          <thead>
            <tr>
              {["No.", "Materi", "Capaian pembelajaran", "Indikator soal", "Level kognitif", "Kesulitan", "Bentuk soal"].map((title) => (
                <th key={title} scope="col">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {questions.map((question) => {
              const count = nameOf(question);
              const { id, topic, outcome, indicator, level, difficulty, form } = question;
              return (
                <tr key={id}>
                  <th scope="row">{question.number}</th>
                  <td>
                    <Edit label={t("studio.materialForQuestion", { count })} value={topic} placeholder={t("studio.materials")} onChange={(topic) => change(id, { topic })} />
                  </td>
                  <td>
                    <Edit
                      label={t("studio.outcomeForQuestion", { count })}
                      value={outcome}
                      placeholder={t("studio.learningOutcome")}
                      onChange={(outcome) => change(id, { outcome })}
                    />
                  </td>
                  <td>
                    <Edit
                      label={t("studio.indicatorForQuestion", { count })}
                      value={indicator}
                      placeholder={t("studio.questionIndicator")}
                      onChange={(indicator) => change(id, { indicator })}
                    />
                  </td>
                  <td>
                    <Choice
                      label={t("studio.cognitiveLevelForQuestion", { count })}
                      value={level}
                      printed={`${level} · ${levelNames[level]}`}
                      onChange={(level) => change(id, { level })}
                    >
                      {(Object.keys(levelNames) as Question["level"][]).map((value) => [value, `${value} · ${t(`studio.cognitive.${value}`)}`])}
                    </Choice>
                  </td>
                  <td>
                    <Choice
                      label={t("studio.difficultyForQuestion", { count })}
                      value={difficulty}
                      printed={difficultyNames[difficulty]}
                      onChange={(difficulty) => change(id, { difficulty })}
                    >
                      {(Object.keys(difficultyNames) as Question["difficulty"][]).map((value) => [value, t(`studio.difficulties.${value}`)])}
                    </Choice>
                  </td>
                  <td>{formNames[form]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Choice<V extends string>({
  label,
  value,
  printed,
  onChange,
  children,
}: {
  label: string;
  value: V;
  printed: string;
  onChange: (value: V) => void;
  children: [V, string][];
}) {
  return (
    <>
      <select className="input exam-cognitive" aria-label={label} value={value} onChange={(event) => onChange(event.target.value as V)}>
        {children.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
      <span className="exam-print-value">{printed}</span>
    </>
  );
}

function Answers({ questions, change }: PartProps) {
  const { t } = useI18n();
  const nameOf = useQuestionName();
  const maximum = questions.reduce((sum, { score }) => sum + score, 0);
  return (
    <>
      <h3 className="exam-document-title">Kunci jawaban & pedoman skor</h3>
      <div className="exam-answer-key">
        {questions.map((question) => {
          const count = nameOf(question);
          const { id, form, answer, explanation, rubric, score, options } = question;
          return (
            <section className="exam-key-item" key={id}>
              <h4>
                {formNames[form]} {question.number}. {question.prompt}
              </h4>
              <div className="exam-key-fields">
                {form === "multipleChoice" ? (
                  <Labelled label="Jawaban">
                    <Choice label={t("studio.answerForQuestion", { count })} value={answer} printed={answer} onChange={(answer) => change(id, { answer })}>
                      {[["", t("studio.chooseAnswer")], ...options.map((_, index): [string, string] => [letter(index), letter(index)])]}
                    </Choice>
                  </Labelled>
                ) : (
                  <Edit
                    label="Jawaban"
                    name={t("studio.answerForQuestion", { count })}
                    visible
                    value={answer}
                    placeholder={t("studio.writeAnswer")}
                    onChange={(answer) => change(id, { answer })}
                  />
                )}
                <Labelled label="Skor maksimal" className="exam-score">
                  <input
                    type="number"
                    aria-label={t("studio.scoreForQuestion", { count })}
                    min={0}
                    max={1000}
                    step={0.5}
                    value={score}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      if (next >= 0 && next <= 1000) change(id, { score: next });
                    }}
                  />
                  <span className="exam-print-value">{score}</span>
                </Labelled>
                <Edit
                  label="Pembahasan"
                  name={t("studio.explanationForQuestion", { count })}
                  visible
                  value={explanation}
                  placeholder={t("studio.writeExplanation")}
                  onChange={(explanation) => change(id, { explanation })}
                />
                {form === "essay" && (
                  <Edit
                    label="Pedoman penskoran"
                    name={t("studio.rubricForQuestion", { count })}
                    visible
                    value={rubric}
                    placeholder={t("studio.rubricPlaceholder")}
                    onChange={(rubric) => change(id, { rubric })}
                  />
                )}
              </div>
            </section>
          );
        })}
      </div>
      <section className="exam-grade-guide">
        <h3>Konversi nilai</h3>
        <p>Nilai = skor perolehan ÷ {maximum} × 100</p>
        <table>
          <thead>
            <tr>
              <th scope="col">Skor perolehan</th>
              <th scope="col">Nilai</th>
            </tr>
          </thead>
          <tbody>
            {[0, 0.25, 0.5, 0.75, 1].map((share) => {
              const score = Math.round(maximum * share * 100) / 100;
              return (
                <tr key={share}>
                  <td>{score}</td>
                  <td>{gradeOf(score, maximum)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}

function Labelled({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={`exam-edit ${className}`}>
      <span className="exam-edit-label">{label}</span>
      {children}
    </div>
  );
}
