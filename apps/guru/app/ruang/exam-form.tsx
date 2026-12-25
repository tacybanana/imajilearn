"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import { CircleCheckIcon, SendIcon, TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import { readDraft, writeDraft, type Answers } from "./drafts";
import type { Attempt } from "./task";

type Question = Schemas["StudentQuestion"];
type Draft = "none" | "restored" | "saved" | "failed";
type Props = { questions: Question[]; slot: string; studentId: string; attempt: Attempt };

export function ExamForm({ questions, slot, studentId, attempt }: Props) {
  const { t } = useI18n();
  const { send, busy, uncertain, problem } = attempt;
  const [answers, setAnswers] = useState<Answers>(() => readDraft(studentId, slot) ?? {});
  const [draft, setDraft] = useState<Draft>(Object.keys(answers).length > 0 ? "restored" : "none");
  const locked = busy || uncertain;
  const change = (next: Answers) => {
    setAnswers(next);
    const saved = writeDraft(studentId, slot, next);
    setDraft(Object.keys(next).length === 0 ? "none" : saved ? "saved" : "failed");
  };
  return (
    <form
      className="room-questions"
      onSubmit={(event) => {
        event.preventDefault();
        void send(answers).then((ok) => ok && writeDraft(studentId, slot, {}));
      }}
    >
      {draft !== "none" && (
        <div className="room-draft" role="status">
          <span>
            {draft === "failed" ? <TriangleAlertIcon size={16} aria-hidden /> : <CircleCheckIcon size={16} aria-hidden />}
            {t(`draft.${draft}`)}
          </span>
          <button type="button" disabled={locked} onClick={() => change({})}>
            {t("room.deleteDraft")}
          </button>
        </div>
      )}
      {questions.map((question) => (
        <article key={question.id} className="room-question">
          <div className="room-question-head">
            <span>
              {t("room.question")} {question.number}
            </span>
            <span>
              {t("room.points")} {question.maxScore}
            </span>
          </div>
          <div className="room-prompt" id={`soal-${question.number}`}>
            {question.prompt}
          </div>
          <AnswerInput question={question} answer={answers[question.id] ?? {}} disabled={locked} onChange={(answer) => change({ ...answers, [question.id]: answer })} />
        </article>
      ))}
      {problem && (
        <p className="room-alert" role="alert">
          {problem}
        </p>
      )}
      <div>
        <button className="room-btn is-primary" disabled={busy}>
          <SendIcon size={18} aria-hidden />
          {t(busy ? "room.submittingAnswers" : "room.submitAnswers")}
        </button>
      </div>
    </form>
  );
}

type InputProps = { question: Question; answer: Schemas["Answer"]; disabled: boolean; onChange: (answer: Schemas["Answer"]) => void };

function AnswerInput({ question, answer, disabled, onChange }: InputProps) {
  const { t } = useI18n();
  if (question.form === "multipleChoice") {
    return (
      <div className="room-options" role="radiogroup" aria-label={t("room.optionsForQuestion", { number: question.number })}>
        {question.options.map(({ value, text }, index) => (
          <label key={value} className={answer.option === value ? "room-option is-selected" : "room-option"}>
            <input type="radio" name={question.id} checked={answer.option === value} disabled={disabled} onChange={() => onChange({ option: value })} />
            <span>
              <strong>{String.fromCharCode(65 + index)}.</strong> {text}
            </span>
          </label>
        ))}
      </div>
    );
  }
  const shared = {
    className: "room-answer",
    maxLength: 2000,
    value: answer.text ?? "",
    disabled,
    "aria-labelledby": `soal-${question.number}`,
    onChange: (event: { target: { value: string } }) => onChange({ text: event.target.value }),
  };
  return question.form === "essay" ? (
    <textarea {...shared} placeholder={t("room.typeYourWrittenAnswerHere")} />
  ) : (
    <input {...shared} placeholder={t("room.typeYourShortAnswerHere")} />
  );
}
