import type { Metadata } from "next";
import { Attendance } from "./attendance";

export const metadata: Metadata = { title: "Absensi" };

export default function AttendancePage() {
  return <Attendance />;
}
