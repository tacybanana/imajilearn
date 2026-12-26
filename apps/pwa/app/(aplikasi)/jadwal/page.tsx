import type { Metadata } from "next";
import { Schedule } from "./schedule";

export const metadata: Metadata = { title: "Jadwal" };

export default function SchedulePage() {
  return <Schedule />;
}
