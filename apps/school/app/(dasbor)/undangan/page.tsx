import type { Metadata } from "next";
import { Page } from "../shell";
import { Invitations } from "./invitations";

export const metadata: Metadata = { title: "Undangan" };

export default function InvitationsPage() {
  return (
    <Page title="Undangan">
      <Invitations />
    </Page>
  );
}
