import { appConfig } from "@imajilearn/ui/next-config";

const base = "/app";
const api = process.env.API_URL ?? "http://127.0.0.1:8080";
const guru = process.env.GURU_ORIGIN ?? "http://localhost:3101";

/** Pages that only exist in the Guru app. Screens shared with it still link to them. */
const guruOnly = ["/kelas", "/nilai", "/ruang-kelas", "/langganan", "/modul-ajar"];

const shared = appConfig();

export default appConfig({
  basePath: base,
  // Installed apps and the redirect address at Google know the API below /app. The shared client calls it at the root.
  rewrites: async () => [
    { source: "/api/v1/:path*", destination: `${api}/api/v1/:path*` },
    { source: "/api/v1/:path*", destination: `${api}/api/v1/:path*`, basePath: false },
  ],
  redirects: async () => [
    { source: "/", destination: `${base}/beranda`, basePath: false, permanent: false },
    { source: "/", destination: "/beranda", permanent: false },
    { source: "/buat-media", destination: "/materi", permanent: false },
    // Addresses from before, which can still sit in a bookmark.
    { source: "/materi", has: [{ type: "query", key: "buka", value: "(?<id>[0-9a-f-]{36})" }], destination: "/materi/:id", permanent: false },
    { source: "/materi", has: [{ type: "query", key: "jenis", value: "mindmap" }], destination: "/materi?jenis=visual", permanent: false },
    { source: "/verifikasi-email", destination: "/daftar/cek-email", permanent: false },
    ...guruOnly.map((path) => ({ source: `${path}/:rest*`, destination: `${guru}${path}/:rest*`, permanent: false })),
  ],
  headers: async () => [
    ...(await shared.headers!()),
    {
      source: "/sw.js",
      headers: [
        { key: "Cache-Control", value: "no-store, max-age=0" },
        { key: "Service-Worker-Allowed", value: `${base}/` },
      ],
    },
  ],
});
