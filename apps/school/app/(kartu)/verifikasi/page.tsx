import { VerifyScreen } from "@imajilearn/ui/auth";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Verifikasi email", referrer: "no-referrer" };

export default function VerifyPage() {
  return <VerifyScreen />;
}
