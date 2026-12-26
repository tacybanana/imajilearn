import type { Metadata } from "next";
import { Suspense } from "react";
import { LessonDemo } from "./lesson-demo";

export const metadata: Metadata = { title: "Demo fotosintesis" };

export default function DemoPage() {
  return (
    <Suspense fallback={<main aria-busy="true" />}>
      <LessonDemo />
    </Suspense>
  );
}
