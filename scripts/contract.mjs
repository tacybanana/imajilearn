import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import openapiTS, { astToString } from "openapi-typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const yaml = execFileSync("go", ["-C", "apps/api", "run", "./cmd/api", "openapi"], {
  cwd: root,
  stdio: ["ignore", "pipe", "inherit"],
  maxBuffer: 32 * 1024 * 1024,
});
writeFileSync(`${root}contracts/openapi.yaml`, yaml);
writeFileSync(`${root}packages/api-client/src/schema.d.ts`, astToString(await openapiTS(yaml.toString("utf8"))));
