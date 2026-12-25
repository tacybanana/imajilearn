import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as Record<string, string>;
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

for (const dir of ["./locales", "../../../apps/guru/locales"]) {
  test(`both languages in ${dir} have the same keys and placeholders`, () => {
    // Indonesian error texts come from the API, so only English lists them.
    const own = (entries: Record<string, string>) => Object.entries(entries).filter(([key]) => !key.startsWith("error."));
    const shape = (path: string) => own(read(path)).map(([key, text]) => `${key} ${placeholders(text)}`).sort();
    assert.deepEqual(shape(`${dir}/id.json`), shape(`${dir}/en.json`));
  });
}
