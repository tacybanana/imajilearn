import type { Metadata } from "next";
import { Room } from "../../../room";

export const metadata: Metadata = { title: "Tugas" };

export default async function TaskPage({ params }: { params: Promise<{ code: string; id: string }> }) {
  const { code, id } = await params;
  return <Room typed={code} taskId={id} />;
}
