import type { Metadata, Viewport } from "next";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@imajilearn/ui/base.css";
import "./school.css";

export const metadata: Metadata = {
  title: { default: "ImajiLearn Sekolah", template: "%s | ImajiLearn Sekolah" },
  description: "Jadwal, presensi, supervisi, dan laporan sekolah dalam satu catatan resmi.",
  icons: { icon: "/brand/imajilearn-school-mark.svg" },
};

export const viewport: Viewport = { themeColor: "#f8fafc" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
