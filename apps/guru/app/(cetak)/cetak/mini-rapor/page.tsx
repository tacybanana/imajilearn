import type { Metadata } from "next";
import { semesterOf } from "../../../classwork/term";
import { MiniReports } from "./mini-reports";

export const metadata: Metadata = { title: "Cetak Mini-Rapor" };

type Query = { kelas?: string; mapel?: string; semester?: string };

export default async function MiniReportPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { kelas, mapel, semester } = await searchParams;
  return <MiniReports start={{ classId: kelas, subjectId: mapel, semester: semesterOf(semester) }} />;
}
