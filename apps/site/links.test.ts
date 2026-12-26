import assert from "node:assert/strict";
import { test } from "node:test";
import { productLinks } from "./links.ts";

test("development falls back to local apps", () => {
  assert.deepEqual(productLinks({}), { guru: "http://localhost:3101", school: "http://localhost:3102" });
});

test("production needs complete HTTPS links", () => {
  assert.throws(() => productLinks({ APP_ENV: "production" }), /GURU_URL/);
  assert.throws(
    () => productLinks({ APP_ENV: "production", GURU_URL: "https://guru.example", SCHOOL_URL: "http://sekolah.example" }),
    /SCHOOL_URL/,
  );
  assert.throws(() => productLinks({ GURU_URL: "javascript:alert(1)" }), /GURU_URL/);
});
