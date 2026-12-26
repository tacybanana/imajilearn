// Runs the real API on a throwaway database next to built Next.js apps. Build the apps first with `npm run build`.
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launch, viewports } from "./browser.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const server = process.env.TEST_DATABASE_URL ?? "postgres://imajilearn_test@127.0.0.1:55441/postgres";
const ports = { guru: 3101, school: 3102, pwa: 3103 };
const psql = (url, sql) => execFileSync(process.env.PG_BIN ? join(process.env.PG_BIN, "psql") : "psql", [url, "-qAtc", sql], { encoding: "utf8" }).trim();

async function waitFor(url) {
  for (let i = 0; i < 100; i++) {
    const response = await fetch(url).catch(() => null);
    if (response?.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`${url} did not start`);
}

/** Password of every account made by signUp. */
export const password = "kata-sandi-uji";

export async function startStack({ apps = ["guru"], env = {}, browserArgs = [] } = {}) {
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
  const browser = await launch(browserArgs);
  await Promise.all([waitFor("http://127.0.0.1:8080/api/v1/health"), ...apps.map((app) => waitFor(`http://localhost:${ports[app]}${app === "pwa" ? "/app/masuk" : "/"}`))]);

  const opened = new Set();
  const stack = {
    browser,
    api,
    sql: (sql) => psql(url, sql),
    url: (app) => `http://localhost:${ports[app]}`,
    /** Returns the link in the newest unread message to an address. */
    mailLink(to) {
      const files = readdirSync(temp)
        .filter((name) => name.endsWith(".json") && !opened.has(name))
        .sort()
        .reverse();
      for (const name of files) {
        const message = JSON.parse(readFileSync(join(temp, name), "utf8"));
        if (message.to !== to) continue;
        opened.add(name);
        return message.text.match(/https?:\/\/\S+/)?.[0];
      }
      throw new Error(`No mail for ${to}`);
    },
    /** Opens a signed-in browser context. Its request method calls the API with the same cookies, for seeding. */
    async signUp(app, name, email, viewport = viewports.laptop) {
      const origin = `http://localhost:${ports[app]}`;
      const context = await browser.newContext({ viewport });
      const request = async (method, path, data) => {
        const response = await context.request.fetch(`${origin}/api/v1${path}`, { method, data, headers: { Origin: origin } });
        if (!response.ok()) throw new Error(`${method} ${path}: ${response.status()} ${await response.text()}`);
        return response.status() === 204 ? undefined : response.json();
      };
      await request("POST", "/auth/register", { name, email, password });
      await request("POST", "/auth/verification", { token: new URL(stack.mailLink(email)).hash.split("=")[1] });
      const page = await context.newPage();
      page.setDefaultTimeout(25_000);
      return { context, page, request };
    },
    /** A school with an active simulated plan, and its admin. */
    async paidSchool(name, email) {
      const admin = await stack.signUp("school", `Admin ${name}`, email);
      const now = new Date(Date.now() + 7 * 3600_000);
      const first = now.getUTCMonth() >= 6;
      await admin.request("POST", "/schools", {
        name,
        npsn: "",
        timezone: "Asia/Jakarta",
        academicYear: now.getUTCFullYear() - (first ? 0 : 1),
        semester: first ? 1 : 2,
        consentVersion: "2.0",
      });
      const invoice = await admin.request("POST", "/school/plan/invoices");
      await admin.request("POST", `/invoices/${invoice.id}/simulated-payment`);
      return admin;
    },
    async joinSchool(admin, name, email, role = "TEACHER", viewport) {
      const { link } = await admin.request("POST", "/school/invitations", { email, role, sendEmail: false });
      const user = await stack.signUp(role === "TEACHER" ? "guru" : "school", name, email, viewport);
      await user.request("POST", "/invitations/claim", { token: link.split("#undangan=")[1], consentVersion: "2.0" });
      return user;
    },
    async stop() {
      await browser.close();
      for (const child of children) child.kill();
      await new Promise((resolve) => setTimeout(resolve, 500));
      psql(server, `drop database if exists ${database} with (force)`);
      rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
    },
  };
  return stack;
}

/** Fails when the page scrolls sideways, and stores a screenshot when SHOTS is set. */
export async function inspect(page, name) {
  await page.waitForTimeout(300); // Entry and resize transitions would otherwise be caught halfway.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 0) throw new Error(`${name} scrolls sideways by ${overflow}px`);
  if (!process.env.SHOTS) return;
  await page.screenshot({ path: join(process.env.SHOTS, `${name}.png`) });
}
