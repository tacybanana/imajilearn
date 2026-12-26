import type { Metadata } from "next";
import { SignIn } from "./sign-in";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return <SignIn />;
}
