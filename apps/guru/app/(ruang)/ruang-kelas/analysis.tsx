"use client";

import { useI18n } from "@imajilearn/ui";
import { ChartColumnIcon } from "lucide-react";
import type { Schemas } from "./shared";

type Item = Schemas["QuestionAnalysis"];

export const forms = { multipleChoice: "portal.multipleChoice", shortAnswer: "portal.shortAnswer", essay: "portal.essay" };

/** Which questions the class still has to talk about. */
export function AnalysisList({ analysis: { students, average, items } }: { analysis: Schemas["Analysis"] }) {
  const { t } = useI18n();
  const hardest = items.filter((item) => item.hardest).sort((a, b) => (a.correctPercent ?? 0) - (b.correctPercent ?? 0));
  return (
    <section className="item-analysis" aria-label={t("portal.questionAnalysis")}>
      <div className="item-analysis-head">
        <h4>
          <ChartColumnIcon size={18} aria-hidden />
          {t("portal.questionAnalysis")}
        </h4>
        {students > 0 && (
          <div className="portal-badges">
            <span className="pill is-empty">{t("portal.studentsSubmitted", { count: students })}</span>
            <span className="pill is-enrichment">{t("portal.classAverage", { average: average ?? "—" })}</span>
            {hardest.length > 0 && <span className="pill is-remedial">{t("portal.reviewQuestions", { numbers: hardest.map(({ number }) => `#${number}`).join(", ") })}</span>}
          </div>
        )}
      </div>
      {students === 0 ? <p className="item-analysis-empty">{t("portal.analysisLater")}</p> : items.map((item) => <Question key={item.number} item={item} />)}
    </section>
  );
}

const tone = ({ hardest, correctPercent }: Item) => (correctPercent === null ? "" : hardest || correctPercent < 50 ? "is-low" : correctPercent < 75 ? "is-mid" : "is-high");

function Question({ item }: { item: Item }) {
  const { t } = useI18n();
  const { correctPercent, distractor, hardest, prompt } = item;
  const short = prompt.replace(/\s+/g, " ").trim();
  return (
    <article className={hardest ? "item-row is-hardest" : "item-row"}>
      <div>
        <div className="portal-badges">
          <strong>{t("portal.questionNumber", { number: item.number })}</strong>
          <span className="pill is-empty">{t(forms[item.form])}</span>
          {hardest && <span className="pill is-remedial">{t("portal.discuss")}</span>}
        </div>
        <span className="item-percent">{correctPercent === null ? t("portal.awaitingGrading") : t("portal.correct", { percent: correctPercent })}</span>
      </div>
      <p>{short.length > 140 ? `${short.slice(0, 140)}…` : short || t("portal.questionTextUnavailable")}</p>
      <div className="item-bar" aria-hidden>
        <i className={tone(item)} style={{ width: `${correctPercent ?? 0}%` }} />
      </div>
      <footer>
        <span>
          {item.graded > 0
            ? t("portal.itemResult", { correct: item.correct, graded: item.graded, average: item.averageScore ?? "—", max: item.maxScore })
            : t("portal.itemWaiting", { count: item.answered, max: item.maxScore })}
        </span>
        {distractor && (
          <span className="item-distractor" title={distractor.text}>
            {t("portal.distractor", { letter: distractor.letter, percent: distractor.percent, count: distractor.count })}
          </span>
        )}
      </footer>
    </article>
  );
}
