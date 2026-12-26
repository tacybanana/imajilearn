import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanPrint } from "../../../studio/plans/plan-print";

export const metadata: Metadata = { title: "Cetak Modul Ajar" };

export default function LessonPlanPrintPage() {
  return (
    <Suspense>
      <PlanPrint />
    </Suspense>
  );
}
