import { LoginScreen } from "@imajilearn/ui/auth";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return <LoginScreen surface="pwa" basePath="/app" />;
}
