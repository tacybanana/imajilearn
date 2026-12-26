import { MaterialPage } from "@guru/(ruang)/materi/[id]/material-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Detail materi" };

export default async function MaterialSourcePage({ params }: { params: Promise<{ id: string }> }) {
  return <MaterialPage id={(await params).id} />;
}
