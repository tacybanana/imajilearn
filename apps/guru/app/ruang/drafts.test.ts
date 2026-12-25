import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { clearDrafts, readDraft, writeDraft } from "./drafts.ts";

const store = new Map<string, string>();
let full = false;
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new Error("quota");
      store.set(key, value);
    },
    removeItem: (key: string) => store.delete(key),
  },
});
beforeEach(() => {
  store.clear();
  full = false;
});

const day = 24 * 60 * 60 * 1000;

test("a draft belongs to one student and one attempt", () => {
  assert.equal(writeDraft("budi", "tugas:1", { a: { option: 0 } }), true);
  assert.deepEqual(readDraft("budi", "tugas:1"), { a: { option: 0 } });
  assert.equal(readDraft("budi", "tugas:2"), undefined);
  assert.equal(readDraft("citra", "tugas:1"), undefined);
  writeDraft("citra", "tugas:1", { a: { text: "x" } });
  assert.equal(readDraft("budi", "tugas:1"), undefined);
});

test("empty, old and surplus drafts go away", () => {
  writeDraft("budi", "lama", { a: { text: "x" } }, 0);
  assert.equal(readDraft("budi", "lama", 8 * day), undefined);
  writeDraft("budi", "kosong", { a: { text: "x" } });
  writeDraft("budi", "kosong", { a: { text: "  " } });
  assert.equal(readDraft("budi", "kosong"), undefined);
  for (let n = 0; n < 15; n++) writeDraft("budi", `t${n}`, { a: { text: "x" } }, day + n);
  assert.equal(readDraft("budi", "t0", day + 20), undefined);
  assert.ok(readDraft("budi", "t14", day + 20));
  clearDrafts();
  assert.equal(store.size, 0);
});

test("broken or full storage never breaks the page", () => {
  store.set("imajilearn_drafts", "{");
  assert.equal(readDraft("budi", "t"), undefined);
  full = true;
  assert.equal(writeDraft("budi", "t", { a: { text: "x" } }), false);
});
