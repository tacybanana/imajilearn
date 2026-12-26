import type { Metadata } from "next";
import { PrintActions } from "../dokumen/print-actions";
import { Page } from "../shell";
import { SchoolLibrary } from "./school-library";

export const metadata: Metadata = { title: "Pustaka Bersama Sekolah" };

export default function LibraryPage() {
  return (
    <Page title="Pustaka Bersama Sekolah" actions={<PrintActions label="Cetak Katalog" />}>
      <SchoolLibrary />
    </Page>
  );
}
