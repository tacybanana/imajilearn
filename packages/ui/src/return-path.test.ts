import assert from "node:assert/strict";
import { test } from "node:test";
import { loginPath, safeReturn } from "./return-path.ts";

test("keeps an internal path with its fragment", () => {
  const path = "/gabung#undangan=ABCD.rahasia";
  assert.equal(safeReturn(new URLSearchParams(loginPath(path).split("?")[1]).get("lanjut")), path);
});

test("dots and slashes elsewhere are fine", () => {
  for (const path of ["/materi/v1.2", "/.well-known", "/beranda?ke=//a/../b", "/akun#a//b"]) assert.equal(safeReturn(path), path);
});

test("rejects every path that can leave the app", () => {
  for (const path of [
    null,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/.//evil.example",
    "/a/..//evil.example",
    "/%2e%2E//evil.example",
    "/..",
    "javascript:alert(1)",
    "/a\nb",
  ]) {
    assert.equal(safeReturn(path), "/beranda");
  }
});
