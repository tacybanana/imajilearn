import type { Metadata } from "next";
import { Suspense } from "react";
import { ExamStudio } from "../../studio/exams/exam-studio";

export const metadata: Metadata = { title: "Soal & ujian" };

export default function ExamPage() {
  return (
    <Suspense>
      <ExamStudio />
    </Suspense>
  );
}
