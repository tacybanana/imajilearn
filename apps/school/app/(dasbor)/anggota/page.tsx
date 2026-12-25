import type { Metadata } from "next";
import { Page } from "../shell";
import { Members } from "./members";

export const metadata: Metadata = { title: "Anggota dan peran" };

export default function MembersPage() {
  return (
    <Page title="Anggota dan peran">
      <Members />
    </Page>
  );
}
