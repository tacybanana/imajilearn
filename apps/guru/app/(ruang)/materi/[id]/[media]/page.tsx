import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { studios } from "../../../../studio/kinds";
import { MaterialPage } from "../material-page";

export const metadata: Metadata = { title: "Materi" };

export default async function MaterialMediaPage({ params }: { params: Promise<{ id: string; media: string }> }) {
  const { id, media } = await params;
  const studio = studios.find(({ segment }) => segment === media);
  if (!studio) notFound();
  return (
    <Suspense>
      <MaterialPage id={id} kind={studio.kind} />
    </Suspense>
  );
}
