"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";

type Props = { task: Schemas["StudentTaskDetail"]; onRetry: () => void };

/** The latest attempt. A score and the key only arrive here once the teacher's setting allows it. */
export function Result({ task, onRetry }: Props) {
  const { t } = useI18n();
  const latest = task.results.at(-1);
  if (!latest) return null;
  const { finalScore, score, maxScore, review } = latest;
  return (
    <section className="room-card" aria-label={t("room.assignmentResults")}>
      <div className="room-score">
        <div>
          <div className="room-pills">
            <span className="room-pill is-done">{t(`submission.${latest.status}`)}</span>
            <span className="room-pill">{t("room.attempt", { number: latest.attempt })}</span>
            {latest.late && <span className="room-pill is-active">{t("room.late")}</span>}
          </div>
          <h2>{t("room.answersSubmitted")}</h2>
          <p className="room-muted">{t(latest.status === "NEEDS_REVIEW" ? "room.waitingForReview" : score === null ? "room.scoreLater" : "room.hereAreYourResults")}</p>
        </div>
        {(finalScore !== null || score !== null) && (
          <div className="room-score-value">
            <span>{t(finalScore !== null ? "room.gradeApprovedByTeacher" : "room.score")}</span>
            <strong>{finalScore ?? `${score} / ${maxScore}`}</strong>
          </div>
        )}
      </div>
      {review.length > 0 && (
        <div className="room-questions">
          <h3>{t("room.answerExplanations")}</h3>
          {review.map((item) => (
            <article key={item.id} className="room-question">
              <div className="room-question-head">
                <span>
                  {t("room.question")} {item.number}
                </span>
                {item.score !== null && (
                  <span className="room-pill is-info">
                    {t("room.scoreLabel")} {item.score}
                  </span>
                )}
              </div>
              <div className="room-prompt">{item.prompt}</div>
              <div className="room-alert is-info">
                <strong>{t("room.answerKey")}</strong> {item.answer || "—"}
                {item.explanation && <p>{item.explanation}</p>}
              </div>
              {item.comment && (
                <div className="room-muted">
                  <strong>{t("room.teachersNote")}</strong> {item.comment}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {task.questions.length > 0 && (
        <div>
          <button type="button" className="room-btn" onClick={onRetry}>
            {t("room.retryAttempt", { count: task.attempts, max: task.maxAttempts })}
          </button>
        </div>
      )}
    </section>
  );
}
