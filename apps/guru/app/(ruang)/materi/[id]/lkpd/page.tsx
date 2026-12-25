import type { Metadata } from "next";
import { MaterialPage } from "../material-page";

export const metadata: Metadata = { title: "Materi" };

export default async function MaterialWorksheetsPage({ params }: { params: Promise<{ id: string }> }) {
  return <MaterialPage id={(await params).id} kind="worksheet" />;
}
