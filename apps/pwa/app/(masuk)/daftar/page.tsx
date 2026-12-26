import { RegisterScreen } from "@imajilearn/ui/auth";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Daftar" };

export default function RegisterPage() {
  return <RegisterScreen surface="pwa" basePath="/app" />;
}
