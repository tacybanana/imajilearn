"use client";

import { Dialog, Dismiss, text, useAction, useErrorText, useI18n } from "@imajilearn/ui";
import type { FormEvent } from "react";
import { useNotify } from "../../notify";
import { forms } from "./analysis";
import { api, call, type Schemas } from "./shared";

type Question = Schemas["ExamQuestion"];
type Submission = Schemas["Submission"];
type Props = {
  path: { id: string; assignmentId: string; submissionId: string };
  questions: Question[];
  row: Schemas["AssignmentRow"];
  submission: Submission;
  onClose: () => void;
  onSaved: () => void;
};

export function Grading({ path, questions, row, submission, onClose, onSaved }: Props) {
  const { t } = useI18n();
  const notify = useNotify();
  const errorText = useErrorText();
  const { run, busy, error } = useAction();
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const mark = ({ id }: Question) => {
      const score = text(data, `score-${id}`);
      return [id, { score: score === "" ? null : Number(score), comment: text(data, `comment-${id}`) }];
    };
    const body = { version: submission.version, marks: Object.fromEntries(questions.map(mark)) as Record<string, Schemas["MarkInput"]> };
    const saved = await run(() => call(api.PUT("/api/v1/classrooms/{id}/assignments/{assignmentId}/submissions/{submissionId}/marks", { params: { path }, body })));
    if (!saved) return;
    notify(t("portal.studentGradingSaved"));
    onSaved();
    form.closest("dialog")?.close();
  };
  return (
    <Dialog
      wide
      title={t("portal.numberAndName", { number: row.rollNumber, name: row.name })}
      locked={busy}
      onClose={onClose}
      intro={
        <p className="quiet">
          {t("portal.statusLabel")} {t(`submission.${submission.status}`)}
          {t("portal.currentScore", { score: submission.score ?? "—", max: submission.maxScore ?? "—" })}
        </p>
      }
      className="grading"
    >
      <form className="dialog-form" onSubmit={save} aria-busy={busy}>
        {questions.map((question, index) => (
          <QuestionMark key={question.id} question={question} number={index + 1} submission={submission} />
        ))}
        {error && (
          <p className="field-error" role="alert">
            {errorText(error)}
          </p>
        )}
        <div className="button-row">
          <button className="btn btn-primary" disabled={busy}>
            {t(busy ? "portal.saving" : "portal.saveGrading")}
          </button>
          <Dismiss disabled={busy}>{t("portal.cancel")}</Dismiss>
        </div>
      </form>
    </Dialog>
  );
}

function answerText({ options }: Question, answer: Schemas["Answer"] | undefined) {
  const { option } = answer ?? {};
  return option === undefined ? answer?.text?.trim() : `${String.fromCharCode(65 + option)}. ${options[option]}`;
}

function QuestionMark({ question, number, submission }: { question: Question; number: number; submission: Submission }) {
  const { t } = useI18n();
  const { id, answer, rubric, score } = question;
  const mark = submission.marks[id];
  return (
    <article className="grading-item">
      <header>
        <strong>
          {t("portal.question")} {number} · {t(forms[question.form])}
        </strong>
        <span className="pill is-empty">{t("portal.maxPoints", { max: score })}</span>
      </header>
      <div>{question.prompt}</div>
      <div className="grading-answer">
        <strong>{t("portal.studentAnswer")}</strong> {answerText(question, submission.answers[id]) || t("portal.unanswered")}
      </div>
      {(answer || rubric) && (
        <div className="grading-key">
          {answer && (
            <div>
              <strong>{t("portal.answerKey")}</strong> {answer}
            </div>
          )}
          {rubric && (
            <div>
              <strong>{t("portal.rubric")}</strong> {rubric}
            </div>
          )}
        </div>
      )}
      <div className="grading-inputs">
        <label className="field">
          <span>{t("portal.scoreRange", { max: score })}</span>
          <input className="input" type="number" name={`score-${id}`} min={0} max={score} step={0.5} placeholder={t("portal.blank")} defaultValue={mark?.score ?? ""} />
        </label>
        <label className="field">
          <span>{t("portal.teacherNoteOptional")}</span>
          <input className="input" name={`comment-${id}`} maxLength={300} placeholder={t("portal.shortFeedbackForTheStudent")} defaultValue={mark?.comment} />
        </label>
      </div>
    </article>
  );
}
