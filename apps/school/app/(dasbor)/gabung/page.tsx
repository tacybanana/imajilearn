import { JoinScreen } from "@imajilearn/ui/school";
import type { Metadata } from "next";
import { Page } from "../shell";

export const metadata: Metadata = { title: "Gabung sekolah", referrer: "no-referrer" };

export default function JoinPage() {
  return (
    <Page title="Gabung sekolah">
      <div className="card stack narrow">
        <JoinScreen />
      </div>
    </Page>
  );
}
