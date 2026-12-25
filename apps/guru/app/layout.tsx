import type { Metadata, Viewport } from "next";
import "@fontsource-variable/nunito-sans/wght.css";
import "@imajilearn/ui/base.css";
import "./guru.css";
import "./icon-motion.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: { default: "ImajiLearn Guru", template: "%s | ImajiLearn Guru" },
  description: "Susun modul ajar, media, LKPD, dan ujian, lalu bagikan ke ruang kelas.",
  icons: { icon: "/brand/imajilearn-mark.svg" },
};

export const viewport: Viewport = { themeColor: "#fdfaf3" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
