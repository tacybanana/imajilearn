import type { Metadata } from "next";
import { SchoolTimetable } from "./school-timetable";

export const metadata: Metadata = { title: "Jadwal" };

export default function SchedulePage() {
  return (
    <div className="stack">
      <h1>Jadwal mengajar</h1>
      <SchoolTimetable />
    </div>
  );
}
