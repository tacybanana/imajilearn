import type { Schemas } from "@imajilearn/api-client";

type Cue = Schemas["Cue"];

/** Which line is sung at a moment, which one the screen should show, and how long until the singing starts. */
export function karaokeAt(cues: Cue[], position: number, lines: number) {
  const current = cues.find((cue) => position >= cue.start && position < cue.end)?.line;
  const next = cues.find((cue) => cue.start > position)?.line;
  const last = cues.at(-1);
  return {
    current,
    focus: last ? (current ?? next ?? lines - 1) : 0,
    finished: last !== undefined && position >= last.end,
    countdown: cues[0] && cues[0].start > position ? Math.ceil(cues[0].start - position) : 0,
  };
}

export const songClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
