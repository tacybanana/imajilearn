import type { Metadata } from "next";
import { NewSchool } from "./new-school";

export const metadata: Metadata = { title: "Daftarkan sekolah" };

export default function NewSchoolPage() {
  return <NewSchool />;
}
