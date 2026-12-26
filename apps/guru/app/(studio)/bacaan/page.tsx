import type { Metadata } from "next";
import { Suspense } from "react";
import { MediaStudio } from "../../studio/media-studio";

export const metadata: Metadata = { title: "Bacaan bergambar" };

export default function ReadingStudioPage() {
  return (
    <Suspense>
      <MediaStudio kind="reading" />
    </Suspense>
  );
}
