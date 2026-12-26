import type { Metadata } from "next";
import { QuickNotes } from "./quick-notes";

export const metadata: Metadata = { title: "Catatan cepat" };

export default function NotesPage() {
  return <QuickNotes />;
}
