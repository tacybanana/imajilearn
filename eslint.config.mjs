import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  {
    ignores: [
      "**/.next/**",
      "**/out/**",
      ".local/**",
      "graphify-out/**",
      "docs/local/**",
      "packages/api-client/src/schema.d.ts",
      "**/next-env.d.ts",
    ],
  },
  ...nextVitals,
  ...nextTypescript,
  { settings: { next: { rootDir: ["apps/*/"] } }, rules: { "@next/next/no-html-link-for-pages": "off" } },
];

export default config;
