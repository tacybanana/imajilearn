// Usage: SITE_URL=http://localhost:3100 node --test tests/browser/site.test.mjs
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { launch, viewports } from "./browser.mjs";

const base = process.env.SITE_URL ?? "http://localhost:3100";
const targets = {
  "ImajiLearn Guru": process.env.GURU_URL ?? "http://localhost:3101",
  "ImajiLearn Sekolah": process.env.SCHOOL_URL ?? "http://localhost:3102",
};
let browser;

before(async () => (browser = await launch()));
after(() => browser.close());

for (const [name, viewport] of Object.entries(viewports)) {
  test(`landing at ${name}`, async () => {
    const context = await browser.newContext({ viewport });
    const requests = [];
    context.on("request", (request) => requests.push(request.url()));
    // The product apps are other deployments, so the test answers for them and only checks where the link goes.
    for (const url of Object.values(targets)) {
      await context.route(`${new URL(url).origin}/**`, (route) => route.fulfill({ body: "ok" }));
    }
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    await page.goto(base, { waitUntil: "networkidle" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scroll");
    assert.deepEqual(requests.filter((url) => url.includes("/api/")), []);

    for (const [label, target] of Object.entries(targets)) {
      const link = page.getByRole("link", { name: label });
      assert.match((await link.getAttribute("rel")) ?? "", /noopener/);
      const [popup] = await Promise.all([context.waitForEvent("page"), link.click()]);
      assert.equal(new URL(popup.url()).href, new URL(target).href);
      await popup.close();
    }
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/site-${name}.png` });
    await context.close();
  });
}
