import type { Schemas } from "@imajilearn/api-client";

export const weekdays = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;

/** 435 becomes 07:15 */
export const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export const lessonTime = ({ weekday, start, end }: Pick<Schemas["Lesson"], "weekday" | "start" | "end">) => `${weekdays[weekday]} · ${clock(start)}–${clock(end)}`;

export const zones: Record<string, string> = { "Asia/Jakarta": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" };
export const zoneLabel = (timezone: string) => zones[timezone] ?? timezone;

export const schoolYear = (year: number) => `${year}/${year + 1}`;

export const termLabel = ({ academicYear, semester, timezone }: Pick<Schemas["Timetable"], "academicYear" | "semester" | "timezone">) =>
  `${schoolYear(academicYear)} · Semester ${semester} · ${zoneLabel(timezone)}`;

export const attendanceLabel = { H: "Hadir", S: "Sakit", I: "Izin", A: "Alpa" } as const;
export type AttendanceStatus = keyof typeof attendanceLabel;
