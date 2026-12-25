import type { Metadata, Viewport } from "next";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "@imajilearn/ui/base.css";
import "./school.css";

export const metadata: Metadata = {
  title: { default: "ImajiLearn Sekolah", template: "%s | ImajiLearn Sekolah" },
  description: "Jadwal, presensi, supervisi, dan laporan sekolah dalam satu catatan resmi.",
  icons: { icon: "/brand/imajilearn-school-mark.svg" },
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
