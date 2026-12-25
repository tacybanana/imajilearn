import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanStudio } from "../../studio/plans/plan-studio";

export const metadata: Metadata = { title: "Modul Ajar" };

export default function LessonPlanPage() {
  return (
    <Suspense>
      <PlanStudio />
    </Suspense>
  );
}
