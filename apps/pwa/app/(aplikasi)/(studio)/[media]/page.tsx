import { studios } from "@guru/studio/kinds";
import { MediaStudio } from "@guru/studio/media-studio";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Media" };
export const dynamicParams = false;
export const generateStaticParams = () => studios.map(({ route }) => ({ media: route.slice(1) }));

/** Notices about finished media lead here from every page. */
export default async function MediaPage({ params }: { params: Promise<{ media: string }> }) {
  const { media } = await params;
  const studio = studios.find(({ route }) => route === `/${media}`);
  if (!studio) notFound();
  return (
    <Suspense>
      <MediaStudio kind={studio.kind} />
    </Suspense>
  );
}
