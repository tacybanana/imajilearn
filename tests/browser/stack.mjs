// Runs the real API on a throwaway database next to built Next.js apps. Build the apps first with `npm run build`.
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launch } from "./browser.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const server = process.env.TEST_DATABASE_URL ?? "postgres://imajilearn_test@127.0.0.1:55441/postgres";
const ports = { guru: 3101, school: 3102, pwa: 3103 };
const psql = (url, sql) =>
  execFileSync(process.env.PG_BIN ? join(process.env.PG_BIN, "psql") : "psql", [url, "-qAtc", sql], { encoding: "utf8" }).trim();

async function waitFor(url) {
  for (let i = 0; i < 100; i++) {
    const response = await fetch(url).catch(() => null);
    if (response?.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`${url} did not start`);
}

export async function startStack({ apps = ["guru"], env = {} } = {}) {
  if (!/@?(127\.0\.0\.1|localhost)[:/]/.test(server)) throw new Error("Browser tests only run against a loopback database");
  mkdirSync(join(root, ".local"), { recursive: true });
  const temp = mkdtempSync(join(root, ".local", "e2e-"));
  const database = `il_e2e_${randomBytes(5).toString("hex")}`;
  const url = Object.assign(new URL(server), { pathname: `/${database}` }).toString();
  const binary = join(temp, process.platform === "win32" ? "api.exe" : "api");
  const children = [];
  psql(server, `create database ${database}`);
  execFileSync("go", ["-C", "apps/api", "build", "-o", binary, "./cmd/api"], { cwd: root, stdio: "inherit" });
  const apiEnv = { ...process.env, DATABASE_URL: url, API_ADDR: "127.0.0.1:8080", TRUST_PROXY: "true", MAIL_DIR: temp, ...env };
  const api = (command) => execFileSync(binary, [command], { env: apiEnv, stdio: "ignore" });
  api("migrate");
  const run = (command, args, options) => children.push(spawn(command, args, { stdio: "ignore", ...options }));
  run(binary, ["serve"], { env: apiEnv });
  for (const app of apps) {
    run(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "start", "-p", String(ports[app])], { cwd: join(root, "apps", app) });
  }
  const browser = await launch();
  await Promise.all([
    waitFor("http://127.0.0.1:8080/api/v1/health"),
    ...apps.map((app) => waitFor(`http://localhost:${ports[app]}${app === "pwa" ? "/app/masuk" : "/"}`)),
  ]);

  const opened = new Set();
  return {
    browser,
    api,
    sql: (sql) => psql(url, sql),
    url: (app) => `http://localhost:${ports[app]}`,
    /** Returns the link in the newest unread message to an address. */
    mailLink(to) {
      const files = readdirSync(temp).filter((name) => name.endsWith(".json") && !opened.has(name)).sort().reverse();
      for (const name of files) {
        const message = JSON.parse(readFileSync(join(temp, name), "utf8"));
        if (message.to !== to) continue;
        opened.add(name);
        return message.text.match(/https?:\/\/\S+/)?.[0];
      }
      throw new Error(`No mail for ${to}`);
    },
    async stop() {
      await browser.close();
      for (const child of children) child.kill();
      await new Promise((resolve) => setTimeout(resolve, 500));
      psql(server, `drop database if exists ${database} with (force)`);
      rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

/** Fails when the page scrolls sideways, and stores a screenshot when SHOTS is set. */
export async function inspect(page, name) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 0) throw new Error(`${name} scrolls sideways by ${overflow}px`);
  if (!process.env.SHOTS) return;
  await page.waitForTimeout(300); // Entry transitions would otherwise be caught halfway.
  await page.screenshot({ path: join(process.env.SHOTS, `${name}.png`) });
}
