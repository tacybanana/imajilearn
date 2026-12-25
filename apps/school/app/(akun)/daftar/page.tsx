import { RegisterScreen } from "@imajilearn/ui/auth";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Buat akun" };

export default function RegisterPage() {
  return <RegisterScreen surface="school" />;
}
