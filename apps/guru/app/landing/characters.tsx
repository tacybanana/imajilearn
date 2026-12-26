"use client";

import { useI18n } from "@imajilearn/ui";
import { ArrowLeftIcon, ArrowRightIcon, PauseIcon, PlayIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Buddy, characters, type BuddyKind } from "./buddies";
import { createPhysics } from "./physics";

/** Centre x, centre y and width in percent of the cluster, then the resting angle in degrees. */
type Place = [x: number, y: number, width: number, angle: number];
type Cluster = Partial<Record<BuddyKind, Place>>;
type Scene = { id: "learn" | "create" | "play"; clusters: Cluster[] };

const stages: Record<"hero" | "cta" | "safe", Scene[]> = {
  hero: [
    {
      id: "learn",
      clusters: [
        { leaf: [78, 20, 25, 14], note: [86, 72, 24, 12], star: [27, 14, 40, -14], rocket: [30, 83, 33, 18], book: [42, 46, 70, -8] },
        { bubble: [76, 11, 36, 8], check: [18, 57, 25, -10], microscope: [89, 74, 27, 8], bulb: [30, 17, 34, -12], eraser: [44, 86, 62, -6], pencil: [62, 45, 50, 10] },
      ],
    },
    {
      id: "create",
      clusters: [
        { leaf: [86, 66, 25, -14], note: [20, 14, 32, -10], star: [44, 42, 66, 8], rocket: [76, 15, 28, 22], book: [38, 79, 56, -12] },
        { bubble: [77, 46, 28, -8], check: [13, 91, 20, 10], microscope: [90, 91, 22, 10], bulb: [80, 73, 34, 12], eraser: [52, 20, 74, 8], pencil: [38, 67, 50, -14] },
      ],
    },
    {
      id: "play",
      clusters: [
        { leaf: [17, 21, 24, -20], note: [86, 16, 26, 16], star: [22, 74, 42, -18], rocket: [50, 36, 56, 14], book: [68, 83, 52, 10] },
        { bubble: [20, 13, 38, -10], check: [90, 12, 24, 12], microscope: [84, 57, 19, -8], bulb: [58, 30, 52, 10], eraser: [66, 82, 60, 12], pencil: [29, 62, 38, -18] },
      ],
    },
  ],
  cta: [
    {
      id: "play",
      clusters: [
        { star: [80, 24, 38, 14], book: [38, 60, 62, -10] },
        { rocket: [22, 30, 30, -14], eraser: [60, 66, 64, 8] },
      ],
    },
  ],
  safe: [{ id: "learn", clusters: [{ check: [16, 17, 15, -12], shield: [85, 22, 20, 12], lock: [12, 60, 19, -10], star: [87, 72, 22, 14], book: [50, 52, 62, -4] }] }],
};

type StageProps = { scenes: keyof typeof stages; paused: boolean; onPausedChange?: (paused: boolean) => void };

/** Characters that follow the pointer and can be dragged. Passing onPausedChange adds the scene and pause controls. */
export function CharacterStage({ scenes, paused, onPausedChange }: StageProps) {
  const { t } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const physics = useRef<ReturnType<typeof createPhysics>>(null);
  const [index, setIndex] = useState(0);
  const stage = stages[scenes];
  const scene = stage[index]!;
  const move = (by: number) => setIndex((index + by + stage.length) % stage.length);

  useEffect(() => {
    physics.current = createPhysics(root.current!);
    return () => physics.current?.destroy();
  }, []);
  useLayoutEffect(() => physics.current?.rehome(), [index]);
  useEffect(() => physics.current?.setPaused(paused), [paused]);

  return (
    <div className="character-stage" data-scene={scene.id} data-paused={paused ? "" : undefined} ref={root}>
      {scene.clusters.map((cluster, side) => (
        <div className="character-cluster" key={side}>
          {/* The first scene sets the order, so a character keeps its element and its momentum between scenes. */}
          {(Object.keys(stage[0]!.clusters[side]!) as BuddyKind[]).map((kind) => (
            <Actor key={kind} kind={kind} place={cluster[kind]!} label={t("landing.hop", { mascot: t(`mascot.${kind}`) })} />
          ))}
        </div>
      ))}
      <div className="character-burst" data-burst aria-hidden />
      {onPausedChange && (
        <div className="character-controls" role="group" aria-label={t("landing.scenes")}>
          <button type="button" className="character-arrow" onClick={() => move(-1)} aria-label={t("landing.previousScene")}>
            <ArrowLeftIcon size={20} aria-hidden />
          </button>
          <p aria-live="polite">{t(`landing.scene.${scene.id}`)}</p>
          <button type="button" className="character-pause" onClick={() => onPausedChange(!paused)} aria-label={t(paused ? "landing.playMotion" : "landing.pauseMotion")}>
            {paused ? <PlayIcon size={16} aria-hidden /> : <PauseIcon size={16} aria-hidden />}
          </button>
          <button type="button" className="character-arrow" onClick={() => move(1)} aria-label={t("landing.nextScene")}>
            <ArrowRightIcon size={20} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

function Actor({ kind, place: [x, y, width, angle], label }: { kind: BuddyKind; place: Place; label: string }) {
  const shared = {
    className: "character-actor",
    "data-actor": kind,
    "data-rest": angle,
    style: { left: `${x}%`, top: `${y}%`, width: `${width}%`, "--rest": `${angle}deg` } as CSSProperties,
  };
  const art = (
    <span className="character-art">
      <Buddy kind={kind} />
    </span>
  );
  return characters.includes(kind) ? (
    <button type="button" aria-label={label} {...shared}>
      {art}
    </button>
  ) : (
    <div aria-hidden {...shared}>
      {art}
    </div>
  );
}
