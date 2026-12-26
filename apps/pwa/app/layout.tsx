import type { Metadata, Viewport } from "next";
import "@fontsource-variable/nunito-sans/wght.css";
import "@imajilearn/ui/base.css";
import "@guru/guru.css";
import "@guru/classwork/classwork.css";
import "@guru/studio/studio.css";
import "./pwa.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: { default: "ImajiLearn", template: "%s · ImajiLearn" },
  icons: {
    icon: [
      { url: "/app/icons/imajilearn.svg", type: "image/svg+xml" },
      { url: "/app/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/app/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: "ImajiLearn", statusBarStyle: "default" },
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#fdfaf3" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
