import { WorksheetStudio } from "@guru/studio/worksheets/worksheet-studio";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "LKPD" };

export default function WorksheetPage() {
  return (
    <Suspense>
      <WorksheetStudio />
    </Suspense>
  );
}
