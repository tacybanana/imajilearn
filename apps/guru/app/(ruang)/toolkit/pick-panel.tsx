"use client";

import { useAccount, useI18n } from "@imajilearn/ui";
import { DicesIcon, RotateCcwIcon, TrophyIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Projector } from "../../projector";
import type { Student } from "./toolkit";
import { useFrames } from "./use-frames";

type Frame = { before: string; name: string; after: string };

/** Ten names in roster order from a random start, like a reel passing by. */
function reelOf(students: Student[]): Frame[] {
  const start = Math.floor(Math.random() * students.length);
  const nameAt = (index: number) => students[(index + students.length) % students.length]!.name;
  return Array.from({ length: 10 }, (_, index) => ({
    before: students.length > 1 ? nameAt(start + index - 1) : "",
    name: nameAt(start + index),
    after: students.length > 2 ? nameAt(start + index + 1) : "",
  }));
}

function readPicked(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function keepPicked(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Without storage the round only lasts as long as this page.
  }
}

/** Picks students one by one. Nobody comes up twice before the round is over. */
export function PickPanel({ classroomId, students }: { classroomId: string; students: Student[] }) {
  const { t } = useI18n();
  const { me } = useAccount();
  const storageKey = `imajilearn-picked:${me.id}:${classroomId}`;
  const [pickedIds, setPickedIds] = useState(() => readPicked(storageKey));
  const [projecting, setProjecting] = useState(false);
  const { frame, play } = useFrames<Frame>();
  const drawing = frame !== undefined;

  const picked = pickedIds.flatMap((id) => students.find((student) => student.id === id) ?? []);
  const current = picked.at(-1);
  const waiting = students.filter((student) => !picked.includes(student));
  const done = waiting.length === 0;

  const keep = useCallback(
    (ids: string[]) => {
      setPickedIds(ids);
      keepPicked(storageKey, ids);
    },
    [storageKey],
  );
  const pick = () => {
    const next = waiting[Math.floor(Math.random() * waiting.length)];
    if (next) play(reelOf(waiting), () => keep([...picked.map((student) => student.id), next.id]));
  };

  useEffect(() => {
    if (!projecting || done) return;
    // A clicker for slides sends Space or Enter.
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || (event.key !== " " && event.key !== "Enter")) return;
      if ((event.target as HTMLElement).closest("button, a, input, select, textarea")) return;
      event.preventDefault();
      pick();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });

  const reset = (label: string) => (
    <button type="button" className={done ? "btn btn-primary" : "btn"} disabled={picked.length === 0 || drawing} onClick={() => keep([])}>
      <RotateCcwIcon size={17} aria-hidden />
      {t(label)}
    </button>
  );
  const next = !done && (
    <button type="button" className="btn btn-primary" disabled={drawing} onClick={pick}>
      <DicesIcon size={17} aria-hidden />
      {t(drawing ? "class.drawing" : current ? "class.pickNextStudent" : "class.pick1Student")}
    </button>
  );
  return (
    <section className="tool-panel" aria-label={t("class.pickAStudentAtRandom2")}>
      <Projector
        onActive={setProjecting}
        toolbar={
          projecting && (
            <>
              {next}
              {(done || picked.length > 0) && reset(done ? "class.resetRound" : "class.reset")}
            </>
          )
        }
      >
        <Stage frame={frame} current={current} />
      </Projector>
      <div className="tool-actions">
        {next}
        {reset("class.resetRound")}
      </div>
      <p className="info-note" role="status">
        {done ? t("class.everyStudentHasBeenPickedResetThe") : t("class.ofStudentsAreWaitingForATurn", { count: waiting.length, total: students.length })}
      </p>
      {picked.length > 0 && (
        <>
          <h2 className="tool-subtitle">
            {t("class.pickedSoFar")}
            {picked.length})
          </h2>
          <ol className="called">
            {picked.map((student) => (
              <li key={student.id}>{student.name}</li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function Stage({ frame, current }: { frame?: Frame; current?: Student }) {
  const { t } = useI18n();
  return (
    <div className="stage draw" data-running={Boolean(frame)}>
      <div className="draw-icon" aria-hidden>
        {current && !frame ? <TrophyIcon /> : <DicesIcon />}
      </div>
      <span className="stage-label" role="status">
        {t(frame ? "class.drawing" : current ? "class.turn" : "class.selectPick1StudentToBegin")}
      </span>
      <div className="draw-window">
        {frame ? (
          <div className="reel" aria-hidden>
            <span className="reel-neighbor">{frame.before}</span>
            <strong key={frame.name} className="stage-name reel-name">
              {frame.name}
            </strong>
            <span className="reel-neighbor">{frame.after}</span>
          </div>
        ) : (
          current && (
            <strong key={current.id} className="stage-name winner" aria-live="polite">
              {current.name}
            </strong>
          )
        )}
      </div>
    </div>
  );
}
