import type { Metadata } from "next";
import { Page } from "../shell";
import { NewSchool } from "./new-school";

export const metadata: Metadata = { title: "Buat sekolah" };

export default function NewSchoolPage() {
  return (
    <Page title="Buat sekolah">
      <NewSchool />
    </Page>
  );
}
