import type { Metadata } from "next";
import { JournalPrint } from "./journal-print";

export const metadata: Metadata = { title: "Cetak Jurnal" };

type Query = { bulan?: string; kelas?: string; mapel?: string };

export default async function JournalPrintPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { bulan, kelas, mapel } = await searchParams;
  return <JournalPrint start={{ month: bulan, classId: kelas, subjectId: mapel }} />;
}
