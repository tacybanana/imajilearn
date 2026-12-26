import type { Metadata } from "next";
import { Suspense } from "react";
import { MediaStudio } from "../../studio/media-studio";

export const metadata: Metadata = { title: "Lagu belajar" };

export default function SongStudioPage() {
  return (
    <Suspense>
      <MediaStudio kind="song" />
    </Suspense>
  );
}
