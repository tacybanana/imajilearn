import type { Schemas } from "@imajilearn/api-client";

export type Answers = Record<string, Schemas["Answer"]>;

type Item = { at: number; answers: Answers };
type Notebook = { studentId: string; items: Record<string, Item> };

const key = "imajilearn_drafts";
const lifetime = 7 * 24 * 60 * 60 * 1000;
const most = 12;

/** Classroom devices are shared, so the answers of whoever used it before are never shown and go away on the next write. */
function open(studentId: string, now: number): Notebook {
  const empty = { studentId, items: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Notebook | null;
    if (saved?.studentId !== studentId || typeof saved.items !== "object") return empty;
    const fresh = Object.entries(saved.items).filter(([, { at }]) => now - at < lifetime);
    return { studentId, items: Object.fromEntries(fresh.sort(([, a], [, b]) => b.at - a.at).slice(0, most)) };
  } catch {
    return empty;
  }
}

export const readDraft = (studentId: string, slot: string, now = Date.now()) => open(studentId, now).items[slot]?.answers;

/** Returns false when the browser has no room left or blocks storage. Without answers the draft goes away. */
export function writeDraft(studentId: string, slot: string, answers: Answers, now = Date.now()) {
  const { items } = open(studentId, now);
  if (Object.values(answers).some((answer) => answer.option !== undefined || answer.text?.trim())) items[slot] = { at: now, answers };
  else delete items[slot];
  try {
    localStorage.setItem(key, JSON.stringify({ studentId, items } satisfies Notebook));
    return true;
  } catch {
    return false;
  }
}

export function clearDrafts() {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing was stored either.
  }
}
