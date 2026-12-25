import { RegisterScreen } from "@imajilearn/ui/auth";
import type { Metadata } from "next";
import { StudentHint } from "./student-hint";

export const metadata: Metadata = { title: "Buat akun" };

export default function RegisterPage() {
  return <RegisterScreen surface="guru" below={<StudentHint />} />;
}
