import type { Metadata } from "next";
import { Journal } from "./journal";

export const metadata: Metadata = { title: "Jurnal Mengajar" };

type Query = { bulan?: string; kelas?: string; mapel?: string };

export default async function JournalPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { bulan, kelas, mapel } = await searchParams;
  return <Journal start={{ month: bulan, classId: kelas, subjectId: mapel }} />;
}
