import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./room.css";

/** The address holds the class code, so search engines and other sites must not get to see it. */
export const metadata: Metadata = { title: "Ruang Kelas", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function RoomLayout({ children }: { children: ReactNode }) {
  return children;
}
