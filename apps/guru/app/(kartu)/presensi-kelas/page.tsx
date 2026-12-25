import type { Metadata } from "next";
import { CheckIn } from "./check-in";

export const metadata: Metadata = { title: "Presensi kelas", referrer: "no-referrer", robots: { index: false } };

export default function CheckInPage() {
  return <CheckIn />;
}
