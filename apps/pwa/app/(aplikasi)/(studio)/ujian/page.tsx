import { ExamStudio } from "@guru/studio/exams/exam-studio";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Soal dan ujian" };

export default function ExamPage() {
  return (
    <Suspense>
      <ExamStudio />
    </Suspense>
  );
}
