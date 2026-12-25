import type { Metadata } from "next";
import { PrintActions } from "../dokumen/print-actions";
import { Page } from "../shell";
import { Monitoring } from "./monitoring";

export const metadata: Metadata = { title: "Pemantauan kelas" };

export default function MonitoringPage() {
  return (
    <Page title="Pemantauan kelas" actions={<PrintActions />}>
      <Monitoring />
    </Page>
  );
}
