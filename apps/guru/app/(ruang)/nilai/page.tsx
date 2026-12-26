import type { Metadata } from "next";
import { semesterOf } from "../../classwork/term";
import { Gradebook } from "./gradebook";

export const metadata: Metadata = { title: "Buku Nilai" };

type Query = { kelas?: string; mapel?: string; semester?: string };

export default async function GradebookPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { kelas, mapel, semester } = await searchParams;
  return <Gradebook start={{ classId: kelas, subjectId: mapel, semester: semesterOf(semester) }} />;
}
