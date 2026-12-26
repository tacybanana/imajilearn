"use client";

import type { Schemas } from "@imajilearn/api-client";
import { Dialog, useI18n } from "@imajilearn/ui";
import { ArrowRightIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, MaximizeIcon } from "lucide-react";
import { startTransition, useEffect, useLayoutEffect, useRef, useState, ViewTransition } from "react";
import { Mascot } from "../mascot";
import { Narration } from "./narration";
import "../projector.css";
import "./reading-view.css";

type Reading = Schemas["Reading"];
type Section = Schemas["ReadingSection"];
type Question = Schemas["Question"];
type Props = { reading: Reading; pictureOf: (index: number) => string | undefined };

/** A lesson one section at a time, on the page or filling the classroom screen. */
export function ReadingView({ reading, pictureOf }: Props) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [question, setQuestion] = useState<Question>();
  const [projecting, setProjecting] = useState(false);
  const lesson = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const total = reading.sections.length;
  const section = reading.sections[index]!;
  const questions = reading.quiz.filter((item) => item.sectionIndex === index);
  const picture = pictureOf(index);

  const go = (next: number) => {
    if (next < 0 || next >= total) return;
    if (projecting) return setIndex(next);
    startTransition(() => setIndex(next));
    heading.current?.scrollIntoView({ block: "nearest" });
  };
  useEffect(() => {
    const sync = () => setProjecting(document.fullscreenElement === lesson.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const project = () => {
    setProjecting(!projecting);
    if (!projecting) lesson.current?.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement === lesson.current) document.exitFullscreen().catch(() => {});
  };

  const narration = <Narration key={index} title={section.heading} paragraphs={section.paragraphs} />;
  const triggers = questions.length > 0 && (
    <div className="question-triggers">
      {questions.map((item, at) => (
        <button
          key={at}
          type="button"
          className="question-trigger"
          aria-label={questions.length === 1 ? t("studio.openClassQuestion") : t("studio.openClassQuestionNumber", { count: at + 1 })}
          onClick={() => setQuestion(item)}
        >
          ?
        </button>
      ))}
    </div>
  );
  const illustration = picture && (
    <div className="reading-illustration">
      {/* eslint-disable-next-line @next/next/no-img-element -- a private picture from the API, already in its final size */}
      <img key={picture} src={picture} alt={`${t("studio.illustrationPrefix")}${section.heading}`} width={1024} height={576} />
    </div>
  );
  return (
    <article ref={lesson} className={projecting ? "immersive-reading classroom-mode" : "immersive-reading"} aria-label={reading.title}>
      {projecting ? (
        <Classroom section={section} index={index} total={total} go={go} exit={project} toolbar={narration} triggers={triggers} illustration={illustration} />
      ) : (
        <>
          <div className="lesson-toolbar">
            {narration}
            <ProjectButton onClick={project} />
          </div>
          <ViewTransition update="immersive-page" default="none">
            <div className="reading-content">
              <h2 ref={heading} data-output-heading tabIndex={-1}>
                {section.heading}
              </h2>
              <div className="reading-columns">
                <div className="reading-paragraphs">
                  {section.paragraphs.map((paragraph, at) => (
                    <div className="paragraph-wrap" key={at}>
                      <p>{paragraph}</p>
                      {at === Math.min(1, section.paragraphs.length - 1) && triggers}
                    </div>
                  ))}
                </div>
                {illustration}
              </div>
            </div>
          </ViewTransition>
          <Pager index={index} total={total} go={go} />
        </>
      )}
      {question && <ClassQuestion item={question} onClose={() => setQuestion(undefined)} />}
    </article>
  );
}

function ProjectButton({ active, onClick }: { active?: boolean; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="projector-button" onClick={onClick}>
      <MaximizeIcon size={18} aria-hidden />
      {t(active ? "projector.exit" : "projector.mode")}
    </button>
  );
}

type PagerProps = { index: number; total: number; go: (index: number) => void };

function Pager({ index, total, go }: PagerProps) {
  const { t } = useI18n();
  return (
    <div className="reading-footer">
      <div className="lesson-progress" role="progressbar" aria-label={t("studio.readingSections")} aria-valuemin={0} aria-valuemax={total} aria-valuenow={index + 1}>
        <span style={{ width: `${((index + 1) / total) * 100}%` }} />
      </div>
      <div className="lesson-pagination">
        <button type="button" className="btn" aria-label={t("studio.previousSection")} disabled={index === 0} onClick={() => go(index - 1)}>
          <ChevronLeftIcon size={20} aria-hidden />
        </button>
        <span aria-live="polite">
          {index + 1} / {total}
        </span>
        <button type="button" className="btn" aria-label={t("studio.nextSection")} disabled={index === total - 1} onClick={() => go(index + 1)}>
          <ChevronRightIcon size={20} aria-hidden />
        </button>
      </div>
    </div>
  );
}

const steps: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 };

type ClassroomProps = PagerProps & { section: Section; exit: () => void; toolbar: React.ReactNode; triggers: React.ReactNode; illustration: React.ReactNode };

/** One section on a projector. The text shrinks until all of it fits, because nobody can scroll from the back row. */
function Classroom({ section, index, total, go, exit, toolbar, triggers, illustration }: ClassroomProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const columns = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const frame = viewport.current;
    const text = columns.current;
    if (!frame || !text) return;
    const fit = () => {
      if (!frame.clientHeight) return;
      text.style.fontSize = "";
      const full = parseFloat(getComputedStyle(text).fontSize);
      let low = 1;
      let high = full;
      while (high - low > 0.1) {
        const size = (low + high) / 2;
        text.style.fontSize = `${size}px`;
        if (text.getBoundingClientRect().height <= frame.clientHeight) low = size;
        else high = size;
      }
      text.style.fontSize = `${high === full ? full : low}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [section]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector("dialog[open]")) return;
      const to = event.key === "Home" ? 0 : event.key === "End" ? total - 1 : steps[event.key] && index + steps[event.key]!;
      if (event.key === "Escape") exit();
      else if (to !== undefined) go(to);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <>
      <header className="lesson-toolbar projector-toolbar">
        {toolbar}
        <ProjectButton active onClick={exit} />
      </header>
      <h2 className="projector-title">{section.heading}</h2>
      <div className={illustration ? "projector-stage with-illustration" : "projector-stage"}>
        <div className={triggers ? "projector-text has-questions" : "projector-text"}>
          <div className="projector-viewport" ref={viewport}>
            <div className="projector-columns" ref={columns}>
              {section.paragraphs.map((paragraph, at) => (
                <p key={at}>{paragraph}</p>
              ))}
            </div>
          </div>
          {triggers}
        </div>
        {illustration}
      </div>
      <Pager index={index} total={total} go={go} />
    </>
  );
}

function ClassQuestion({ item, onClose }: { item: Question; onClose: () => void }) {
  const { t } = useI18n();
  const [choice, setChoice] = useState<number>();
  const [checked, setChecked] = useState(false);
  const correct = choice === item.answerIndex;
  const wrong = checked && !correct;
  return (
    <Dialog
      title={item.question}
      wide
      className="immersive-quiz"
      intro={
        <div className="quiz-character" aria-hidden>
          <Mascot kind={wrong ? "eraser" : "pencil"} mood={wrong ? "think" : "happy"} />
        </div>
      }
      onClose={onClose}
    >
      <div className="quiz-layout">
        <div className="quiz-content">
          <fieldset className="answers">
            <legend className="sr-only">{t("studio.classQuestion")}</legend>
            {item.options.map((option, at) => (
              <label key={at} className={`answer${choice === at ? " chosen" : ""}${checked && at === item.answerIndex ? " correct" : ""}`}>
                <input
                  type="radio"
                  name="answer"
                  checked={choice === at}
                  onChange={() => {
                    setChoice(at);
                    setChecked(false);
                  }}
                />
                <span className="answer-letter">{String.fromCharCode(65 + at)}</span>
                <span>{option}</span>
                {checked && at === item.answerIndex && <CheckIcon size={20} aria-hidden />}
              </label>
            ))}
          </fieldset>
          <div aria-live="polite">
            {checked && (
              <div className={`answer-feedback ${correct ? "is-correct" : "is-retry"}`}>
                <strong>{t(correct ? "studio.answerCorrect" : "studio.answerIncorrect")}</strong>
                <p>{item.explanation}</p>
              </div>
            )}
          </div>
          <div className="quiz-actions">
            {checked ? (
              <>
                <button type="button" className="button" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
                  {t("studio.continueLearning")}
                  <ArrowRightIcon size={20} aria-hidden />
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setChoice(undefined);
                    setChecked(false);
                  }}
                >
                  {t("retry")}
                </button>
              </>
            ) : (
              <button type="button" className="button" disabled={choice === undefined} onClick={() => setChecked(true)}>
                {t("studio.answerKey")}
                <CheckIcon size={20} aria-hidden />
              </button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
