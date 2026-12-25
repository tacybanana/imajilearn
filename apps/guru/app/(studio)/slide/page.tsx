import type { Metadata } from "next";
import { Suspense } from "react";
import { MediaStudio } from "../../studio/media-studio";

export const metadata: Metadata = { title: "Slide" };

export default function SlidesStudioPage() {
  return (
    <Suspense>
      <MediaStudio kind="slides" />
    </Suspense>
  );
}
