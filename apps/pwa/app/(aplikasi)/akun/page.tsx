import type { Metadata } from "next";
import { Suspense } from "react";
import { Account } from "./account";

export const metadata: Metadata = { title: "Akun" };

export default function AccountPage() {
  return (
    <Suspense>
      <Account />
    </Suspense>
  );
}
