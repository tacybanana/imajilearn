import { JoinScreen } from "@imajilearn/ui/school";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Undangan sekolah", referrer: "no-referrer" };

export default function JoinPage() {
  return <JoinScreen title />;
}
