import { MaterialPage } from "@guru/(ruang)/materi/[id]/material-page";
import { studios } from "@guru/studio/kinds";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Detail materi" };

export default async function MaterialMediaPage({ params }: { params: Promise<{ id: string; media: string }> }) {
  const { id, media } = await params;
  const kind = media === "lkpd" ? "worksheet" : studios.find(({ segment }) => segment === media)?.kind;
  if (!kind) notFound();
  return (
    <Suspense>
      <MaterialPage id={id} kind={kind} />
    </Suspense>
  );
}
