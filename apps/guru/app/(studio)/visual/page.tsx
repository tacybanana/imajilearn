import type { Metadata } from "next";
import { Suspense } from "react";
import { MediaStudio } from "../../studio/media-studio";

export const metadata: Metadata = { title: "Visual interaktif" };

export default function VisualStudioPage() {
  return (
    <Suspense>
      <MediaStudio kind="visual" />
    </Suspense>
  );
}
