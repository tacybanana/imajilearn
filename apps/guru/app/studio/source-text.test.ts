import assert from "node:assert/strict";
import { test } from "node:test";
import { sourceBlocks } from "./source-text.ts";

test("lesson text becomes headings, paragraphs, lists and captions", () => {
  const text = "BAB 1 Udara\nUdara ada di mana-mana.\nKita menghirupnya.\n\n1. Hidung\n2. Paru-paru\n- Tanpa nomor\nGambar 1 Paru-paru\n## Penutup";
  assert.deepEqual(sourceBlocks(text), [
    { kind: "heading", level: 2, text: "BAB 1 Udara" },
    { kind: "paragraph", text: "Udara ada di mana-mana.\nKita menghirupnya." },
    {
      kind: "list",
      items: [
        { text: "Hidung", value: 1 },
        { text: "Paru-paru", value: 2 },
      ],
    },
    { kind: "list", items: [{ text: "Tanpa nomor" }] },
    { kind: "caption", text: "Gambar 1 Paru-paru" },
    { kind: "heading", level: 2, text: "Penutup" },
  ]);
});
