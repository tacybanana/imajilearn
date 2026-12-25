import type { Metadata } from "next";
import { Schedule } from "./schedule";
import { SchoolTimetable } from "./school-timetable";

export const metadata: Metadata = { title: "Jadwal" };

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ baru?: string }> }) {
  const { baru } = await searchParams;
  return (
    <>
      <SchoolTimetable />
      <Schedule startNew={baru === "1"} />
    </>
  );
}
