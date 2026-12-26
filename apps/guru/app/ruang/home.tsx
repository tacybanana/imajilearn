"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { momentText, useI18n, useLoad } from "@imajilearn/ui";
import { BookOpenIcon, CircleCheckIcon, ClipboardCheckIcon, ClockIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { showCode } from "../classwork/room-code";
import { Skeleton } from "../skeleton";
import { RoomTrouble } from "./trouble";

type Session = Schemas["StudentSession"];
type Task = Schemas["StudentTask"];

/** What to do, what to read, and what is done. A practice that can be repeated stands under both. */
function sort(tasks: Task[]) {
  const again = (task: Task) => task.mode === "LATIHAN" && !task.closed && task.attempts < task.maxAttempts;
  const waiting = tasks.filter((task) => !task.status);
  return {
    todo: tasks.filter((task) => task.source !== "MATERIAL" && (!task.status || again(task))),
    materials: waiting.filter((task) => task.source === "MATERIAL"),
    done: tasks.filter((task) => task.status),
  };
}

export function Home({ session, again }: { session: Session; again: () => void }) {
  const { t } = useI18n();
  const state = useLoad(session.student.id, () => call(api.GET("/api/v1/student/assignments")));
  if (!state.data) return state.error ? <RoomTrouble error={state.error} again={again} /> : <Skeleton label={t("room.loadingClassroom")} />;
  const { todo, materials, done } = sort(state.data.items);
  const cards = (tasks: Task[], finished = false) => tasks.map((task) => <TaskCard key={task.id} task={task} code={session.code} finished={finished} />);
  return (
    <div className="room-sections">
      <section className="room-card is-greeting">
        <div>
          <h1>{t("room.greeting", { name: session.student.name })}</h1>
          <p className="room-muted">{t("room.classAndRoll", { name: session.classroom, number: session.student.rollNumber })}</p>
        </div>
        <span className="room-pill is-info">
          {t("room.code")} {showCode(session.code)}
        </span>
      </section>
      <Section id="todo" Icon={ClipboardCheckIcon} title={t("room.activeAssignments", { count: todo.length })} empty={t("room.nothingToDo")}>
        {cards(todo)}
      </Section>
      <Section id="materials" Icon={BookOpenIcon} title={t("room.learningMaterials", { count: materials.length })} empty={t("room.noUnreadMaterials")}>
        {cards(materials)}
      </Section>
      <Section id="done" Icon={CircleCheckIcon} title={t("room.finishedAssignments", { count: done.length })} empty={t("room.nothingDone")}>
        {cards(done, true)}
      </Section>
    </div>
  );
}

function Section({ id, Icon, title, empty, children }: { id: string; Icon: LucideIcon; title: string; empty: string; children: ReactNode[] }) {
  return (
    <section className="room-section" aria-labelledby={id}>
      <h2 id={id}>
        <Icon size={20} aria-hidden />
        {title}
      </h2>
      {children.length > 0 ? <div className="room-tasks">{children}</div> : <div className="room-empty">{empty}</div>}
    </section>
  );
}

const modes = { BACA: "room.read", LATIHAN: "room.practice", NILAI: "room.gradedAssignment" };

function TaskCard({ task, code, finished }: { task: Task; code: string; finished: boolean }) {
  const { t, lang } = useI18n();
  const { instructions } = task;
  return (
    <Link href={`/ruang/${code}/tugas/${task.id}`} className="room-task">
      <div className="room-pills">
        <span className={`room-pill ${finished ? "is-done" : "is-active"}`}>{t(finished ? `submission.${task.status}` : modes[task.mode])}</span>
        <span className="room-pill">{t(task.place === "KELAS" ? "room.inClass" : "room.homework")}</span>
        {task.closed && !finished && <span className="room-pill">{t("room.pastDue")}</span>}
      </div>
      <strong>{task.title}</strong>
      {instructions && <p className="room-muted is-small">{instructions.length > 90 ? `${instructions.slice(0, 90)}…` : instructions}</p>}
      {task.dueAt && (
        <span className="room-muted is-due">
          <ClockIcon size={13} aria-hidden />
          {t("room.due")} {momentText(task.dueAt, lang)}
        </span>
      )}
    </Link>
  );
}
