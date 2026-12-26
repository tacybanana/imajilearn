import type { Metadata } from "next";
import { PrintActions } from "../dokumen/print-actions";
import { Page } from "../shell";
import { Reports } from "./reports";

export const metadata: Metadata = { title: "Laporan & Paket Bukti" };

export default function ReportsPage() {
  return (
    <Page title="Laporan & Paket Bukti" actions={<PrintActions label="Cetak A4 / F4" />}>
      <Reports />
    </Page>
  );
}
