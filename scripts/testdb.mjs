// Starts or stops a throwaway PostgreSQL cluster in .local/pg. Trust auth is safe because it only listens on loopback.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const data = join(root, ".local", "pg");
const bin = (name) => (process.env.PG_BIN ? join(process.env.PG_BIN, name) : name);

// Inherited pipes would keep the caller waiting on the server itself, so pg_ctl writes to a log file instead.
const run = (name, args) => {
  const { status, error } = spawnSync(bin(name), args, { stdio: "ignore" });
  if (error) throw new Error(`${name} tidak ditemukan. Set PG_BIN ke folder bin PostgreSQL.`);
  return status;
};

if (process.argv[2] === "stop") {
  process.exit(run("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]));
}
if (!existsSync(join(data, "PG_VERSION"))) {
  mkdirSync(join(root, ".local"), { recursive: true });
  if (run("initdb", ["-D", data, "-U", "imajilearn_test", "-A", "trust", "-E", "UTF8", "--no-locale", "--no-sync"]) !== 0) {
    process.exit(1);
  }
  appendFileSync(
    join(data, "postgresql.conf"),
    "\nlisten_addresses='127.0.0.1'\nport=55441\nshared_buffers=64MB\nfsync=off\nsynchronous_commit=off\n",
  );
}
const running = run("pg_ctl", ["-D", data, "status"]) === 0;
if (!running && run("pg_ctl", ["-D", data, "-l", join(root, ".local", "pg.log"), "-w", "start"]) !== 0) process.exit(1);
console.log("PostgreSQL uji: postgres://imajilearn_test@127.0.0.1:55441/postgres");
