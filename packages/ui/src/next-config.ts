import type { NextConfig } from "next";

/**
 * Settings shared by the apps that call the API. In production a reverse proxy sends /api/v1 to Go,
 * and the rewrite only serves local and preview runs.
 */
export function appConfig(overrides: NextConfig = {}): NextConfig {
  const api = process.env.API_URL ?? "http://127.0.0.1:8080";
  return {
    poweredByHeader: false,
    transpilePackages: ["@imajilearn/ui", "@imajilearn/api-client"],
    rewrites: async () => [{ source: "/api/v1/:path*", destination: `${api}/api/v1/:path*` }],
    headers: async () => [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
        ],
      },
    ],
    ...overrides,
  };
}
