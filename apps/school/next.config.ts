import { appConfig } from "@imajilearn/ui/next-config";

const signedIn = ["session", "__Host-session"];

export default appConfig({
  redirects: async () => [
    // The dashboard used to live at the root, so signed-in people still land there.
    ...signedIn.map((key) => ({ source: "/", has: [{ type: "cookie" as const, key }], destination: "/beranda", permanent: false })),
    { source: "/landing", destination: "/", permanent: false },
    { source: "/verifikasi-email", destination: "/daftar/cek-email", permanent: false },
  ],
});
