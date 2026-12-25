import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "../shell";
import { Account } from "./account";

export const metadata: Metadata = { title: "Akun saya" };

export default function AccountPage() {
  return (
    <Page title="Akun saya">
      <Suspense>
        <Account />
      </Suspense>
    </Page>
  );
}
