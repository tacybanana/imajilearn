import { LoginScreen } from "@imajilearn/ui/auth";
import type { Metadata } from "next";
import { RegisterSchool } from "../register-school";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return <LoginScreen surface="school" beside={<RegisterSchool />} />;
}
