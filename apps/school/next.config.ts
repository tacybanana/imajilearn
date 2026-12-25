import { appConfig } from "@imajilearn/ui/next-config";

export default appConfig({
  // Bookmarked addresses of the previous product.
  redirects: async () => [
    { source: "/landing", destination: "/", permanent: false },
    { source: "/undangan", destination: "/anggota", permanent: false },
    { source: "/verifikasi-email", destination: "/daftar/cek-email", permanent: false },
  ],
});
