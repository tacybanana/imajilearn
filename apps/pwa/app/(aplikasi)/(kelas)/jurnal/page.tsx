import type { Metadata } from "next";
import { Journal } from "./journal";

export const metadata: Metadata = { title: "Jurnal mengajar" };

export default function JournalPage() {
  return <Journal />;
}
