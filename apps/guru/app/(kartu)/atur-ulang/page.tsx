import { ResetScreen } from "@imajilearn/ui/auth";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Kata sandi baru", referrer: "no-referrer" };

export default function ResetPage() {
  return <ResetScreen />;
}
