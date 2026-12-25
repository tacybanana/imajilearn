import type { Metadata } from "next";
import { PrintActions } from "../dokumen/print-actions";
import { Page } from "../shell";
import { SchoolSupervision } from "./school-supervision";

export const metadata: Metadata = { title: "Supervisi dan akreditasi" };

export default function SupervisionPage() {
  return (
    <Page title="Supervisi dan akreditasi" actions={<PrintActions />}>
      <SchoolSupervision />
    </Page>
  );
}
