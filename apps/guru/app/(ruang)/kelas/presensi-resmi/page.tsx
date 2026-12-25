import type { Metadata } from "next";
import { Suspense } from "react";
import { OfficialAttendance } from "./official-attendance";

export const metadata: Metadata = { title: "Presensi Kelas Resmi" };

export default function OfficialAttendancePage() {
  return (
    <div className="stack">
      <h1>Presensi Kelas Resmi</h1>
      <Suspense>
        <OfficialAttendance />
      </Suspense>
    </div>
  );
}
