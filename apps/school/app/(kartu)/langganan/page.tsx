import type { Metadata } from "next";
import { SchoolPlan } from "./school-plan";

export const metadata: Metadata = { title: "Paket Sekolah" };

export default function PlanPage() {
  return <SchoolPlan />;
}
