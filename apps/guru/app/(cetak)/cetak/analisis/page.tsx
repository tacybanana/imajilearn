import type { Metadata } from "next";
import { semesterOf } from "../../../classwork/term";
import { Analysis } from "./analysis";

export const metadata: Metadata = { title: "Cetak Analisis" };

type Query = { kelas?: string; mapel?: string; semester?: string };

export default async function AnalysisPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { kelas, mapel, semester } = await searchParams;
  return <Analysis start={{ classId: kelas, subjectId: mapel, semester: semesterOf(semester) }} />;
}
