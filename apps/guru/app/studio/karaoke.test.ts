import assert from "node:assert/strict";
import { test } from "node:test";
import { karaokeAt, songClock } from "./karaoke.ts";

const cues = [
  { line: 0, start: 2.4, end: 4 },
  { line: 1, start: 5, end: 7 },
  { line: 0, start: 8, end: 9 },
];

test("karaoke follows the song", () => {
  assert.deepEqual(karaokeAt(cues, 0, 3), { current: undefined, focus: 0, finished: false, countdown: 3 });
  assert.deepEqual(karaokeAt(cues, 4.5, 3), { current: undefined, focus: 1, finished: false, countdown: 0 });
  assert.equal(karaokeAt(cues, 8.5, 3).current, 0);
  assert.deepEqual(karaokeAt(cues, 9, 3), { current: undefined, focus: 2, finished: true, countdown: 0 });
  assert.deepEqual(karaokeAt([], 9, 3), { current: undefined, focus: 0, finished: false, countdown: 0 });
  assert.equal(songClock(125.9), "2:05");
});
