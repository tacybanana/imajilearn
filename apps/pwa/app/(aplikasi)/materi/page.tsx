import type { Metadata } from "next";
import { Suspense } from "react";
import { Materials } from "./materials";

export const metadata: Metadata = { title: "Materi" };

export default function MaterialsPage() {
  return (
    <Suspense>
      <Materials />
    </Suspense>
  );
}
