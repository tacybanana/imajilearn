import assert from "node:assert/strict";
import { test } from "node:test";
import { layFoldable, page } from "./foldable-layout.ts";
import { panelCounts, problemsOf, shuffled, templates, type Body } from "./worksheet.ts";

const blank: Body = { type: "matching", difficulty: "mixed", count: 4, template: "", illustrated: false, wordBank: false, instruction: "", notes: "", picture: "" };

test("every foldable fits on the page and no two parts overlap", () => {
  for (const template of templates) {
    for (let panels = panelCounts[template].min; panels <= panelCounts[template].max; panels++) {
      for (const cover of [false, true]) {
        const layout = layFoldable(template, panels, cover);
        const parts = [layout.header, ...(layout.cover ? [layout.cover] : []), ...layout.boxes, ...layout.glue];
        const name = `${template} with ${panels} panels`;
        for (const [i, a] of parts.entries()) {
          assert.ok(a.width > 0 && a.height > 0 && a.x >= 0 && a.y >= 0, name);
          assert.ok(a.x + a.width <= page.safeWidth + 1e-6 && a.y + a.height <= page.safeHeight + 1e-6, name);
          for (const b of parts.slice(i + 1)) {
            const apart = a.x + a.width <= b.x + 1e-6 || b.x + b.width <= a.x + 1e-6 || a.y + a.height <= b.y + 1e-6 || b.y + b.height <= a.y + 1e-6;
            assert.ok(apart, `${name}: ${JSON.stringify([a, b])}`);
          }
        }
        for (const { y1, y2 } of [...layout.cuts, ...layout.folds]) assert.ok(Math.max(y1, y2) <= page.safeHeight, name);
        const shown = new Set(layout.boxes.map(({ panel }) => panel));
        assert.equal(shown.size, panels, name);
      }
    }
  }
});

test("a shuffled column keeps its order and is never the answer", () => {
  const items = ["a", "b", "c", "d"].map((id) => ({ id }));
  assert.deepEqual(
    shuffled(items).map(({ id }) => id),
    ["b", "c", "d", "a"],
  );
  const mixed = ["d", "a", "c"].map((id) => ({ id }));
  assert.deepEqual(
    shuffled(mixed).map(({ id }) => id),
    ["a", "c", "d"],
  );
  assert.deepEqual(shuffled([]), []);
});

test("problems name the field and the rule", () => {
  const pair = (id: string, left: string, right: string) => ({ id, left, right });
  const problems = problemsOf({
    ...blank,
    notes: "n".repeat(501),
    matching: { pairs: [pair("1", "Akar", "Menyerap air"), pair("2", " akar ", ""), pair("3", "Daun", "d".repeat(121))] },
  });
  assert.deepEqual(problems, {
    notes: { key: "studio.fieldTooLong", values: { count: 500 } },
    "pairs.1.right": { key: "studio.fieldRequired" },
    "pairs.2.right": { key: "studio.fieldTooLong", values: { count: 120 } },
    "pairs.1.left": { key: "studio.fieldRepeated", values: { count: 1 } },
  });
  assert.deepEqual(problemsOf({ ...blank, matching: { pairs: [pair("1", "Akar", "Menyerap air"), pair("2", "Daun", "Membuat makanan")] } }), {});
});
