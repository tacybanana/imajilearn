"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { momentText, useAction, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { ArrowLeftIcon, CircleCheckIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Skeleton } from "../skeleton";
import type { Answers } from "./drafts";
import { ExamForm } from "./exam-form";
import { MediaViewer } from "./media";
import { Result } from "./result";
import { RoomTrouble } from "./trouble";
import { WorksheetView } from "./worksheet";

type Detail = Schemas["StudentTaskDetail"];
type Session = Schemas["StudentSession"];

export function Task({ id, session, again }: { id: string; session: Session; again: () => void }) {
  const { t } = useI18n();
  const state = useLoad(id, () => call(api.GET("/api/v1/student/assignments/{id}", { params: { path: { id } } })));
  const [sent, setSent] = useState<Detail>();
  const task = sent ?? state.data;
  if (!task) return state.error ? <RoomTrouble error={state.error} again={again} /> : <Skeleton label={t("room.loadingClassroom")} />;
  return (
    <div className="room-sections">
      <div>
        <Link href={`/ruang/${session.code}`} className="room-btn is-back">
          <ArrowLeftIcon size={16} aria-hidden />
          {t("room.backToStudentHome")}
        </Link>
      </div>
      <TaskHead task={task} />
      {task.mode === "BACA" ? <ReadTask task={task} studentId={session.student.id} onSent={setSent} /> : <Exam task={task} studentId={session.student.id} onSent={setSent} />}
    </div>
  );
}

function TaskHead({ task }: { task: Detail }) {
  const { t, lang } = useI18n();
  return (
    <section className="room-card">
      <div className="room-pills">
        <span className="room-pill is-info">{task.mode}</span>
        <span className="room-pill">{t(task.place === "KELAS" ? "room.inClass" : "room.homework")}</span>
        {task.dueAt && (
          <span className="room-pill">
            {t("room.dueLabel")} {momentText(task.dueAt, lang)}
          </span>
        )}
        {task.closed && <span className="room-pill is-active">{t("room.theDeadlineHasPassed")}</span>}
      </div>
      <h1>{task.title}</h1>
      {task.instructions && <p className="room-muted is-typed">{task.instructions}</p>}
    </section>
  );
}

type Props = { task: Detail; studentId: string; onSent: (task: Detail) => void };

/**
 * Sends the next attempt. Without an answer from the server it may or may not have arrived. The same request again settles that,
 * and until then the answers have to stay as they are.
 */
function useAttempt({ task, studentId, onSent }: Props) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const { run, busy, error } = useAction();
  const uncertain = error !== undefined && (error.status === 0 || error.status >= 500);
  const send = (answers: Answers) =>
    run(async () => {
      const path = { id: task.id, attempt: task.mode === "BACA" ? 1 : task.attempts + 1 };
      onSent(await call(api.PUT("/api/v1/student/assignments/{id}/attempts/{attempt}", { params: { path }, body: { studentId, answers } })));
    });
  return { send, busy, uncertain, problem: error && (uncertain ? t("room.submitAmbiguousRetry") : errorText(error)) };
}

export type Attempt = ReturnType<typeof useAttempt>;

function ReadTask(props: Props) {
  const { t, lang } = useI18n();
  const { task } = props;
  const { send, busy, problem } = useAttempt(props);
  const done = task.results.at(-1);
  return (
    <section className="room-card">
      {task.worksheet ? (
        <WorksheetView worksheet={task.worksheet} />
      ) : (
        <>
          <MediaViewer taskId={task.id} media={task.media} />
          {task.media.length > 0 && <p className="room-muted">{t("room.followInstructions")}</p>}
        </>
      )}
      {done ? (
        <div className="room-alert is-success">
          <CircleCheckIcon size={17} aria-hidden />
          {t("room.markedAsComplete", { date: momentText(done.submittedAt, lang) })}
        </div>
      ) : (
        <div>
          <button type="button" className="room-btn is-primary" disabled={busy || task.closed} onClick={() => send({})}>
            <CircleCheckIcon size={18} aria-hidden />
            {t(busy ? "room.saving" : task.source === "MATERIAL" ? "room.markMaterialComplete" : "room.markAsComplete")}
          </button>
          {problem && (
            <p className="room-alert" role="alert">
              {problem}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function Exam({ task, studentId, onSent }: Props) {
  const [retrying, setRetrying] = useState(false);
  const attempt = useAttempt({
    task,
    studentId,
    onSent: (next) => {
      setRetrying(false);
      onSent(next);
    },
  });
  if (task.questions.length > 0 && (task.attempts === 0 || retrying)) {
    return <ExamForm key={task.attempts} questions={task.questions} slot={`${task.id}:${task.attempts + 1}`} studentId={studentId} attempt={attempt} />;
  }
  return <Result task={task} onRetry={() => setRetrying(true)} />;
}
