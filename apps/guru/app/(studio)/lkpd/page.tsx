import type { Metadata } from "next";
import { Suspense } from "react";
import { WorksheetStudio } from "../../studio/worksheets/worksheet-studio";

export const metadata: Metadata = { title: "LKPD" };

export default function WorksheetPage() {
  return (
    <Suspense>
      <WorksheetStudio />
    </Suspense>
  );
}
