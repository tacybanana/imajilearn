import type { Metadata } from "next";
import { Toolkit } from "./toolkit";

export const metadata: Metadata = { title: "Toolkit Kelas" };

export default async function ToolkitPage({ searchParams }: { searchParams: Promise<{ kelas?: string }> }) {
  const { kelas } = await searchParams;
  return <Toolkit startClass={kelas} />;
}
