import type { Metadata } from "next";
import { TeacherPlan } from "./teacher-plan";

export const metadata: Metadata = { title: "Paket Guru" };

export default function PlanPage() {
  return <TeacherPlan />;
}
