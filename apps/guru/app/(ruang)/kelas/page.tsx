import type { Metadata } from "next";
import { Classes } from "./classes";

export const metadata: Metadata = { title: "Kelas & Nilai" };

export default async function ClassesPage({ searchParams }: { searchParams: Promise<{ kelas?: string; tab?: string }> }) {
  const { kelas, tab } = await searchParams;
  return <Classes startId={kelas} startTab={tab} />;
}
