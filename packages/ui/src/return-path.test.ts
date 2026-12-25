import assert from "node:assert/strict";
import { test } from "node:test";
import { loginPath, safeReturn } from "./return-path.ts";

test("keeps an internal path with its fragment", () => {
  const path = "/gabung#undangan=ABCD.rahasia";
  assert.equal(safeReturn(new URLSearchParams(loginPath(path).split("?")[1]).get("lanjut")), path);
});

test("rejects every path that can leave the app", () => {
  for (const path of [null, "", "https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/a\nb"]) {
    assert.equal(safeReturn(path), "/beranda");
  }
});
