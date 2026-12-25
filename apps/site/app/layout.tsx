import type { Metadata, Viewport } from "next";
import "@fontsource-variable/nunito-sans/wght.css";
import "./site.css";

export const metadata: Metadata = {
  title: "ImajiLearn untuk Guru dan Sekolah",
  description: "Siapkan bahan ajar dan kelola administrasi sekolah dengan ImajiLearn.",
  icons: { icon: "/brand/imajilearn-mark.svg" },
};

export const viewport: Viewport = { themeColor: "#fdfaf3" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
