"use client";

import { PageHeader } from "@imajilearn/ui";
import { AccountScreen } from "@imajilearn/ui/auth";
import { Suspense } from "react";

export default function AccountPage() {
  return (
    <>
      <PageHeader title="Akun" />
      <Suspense>
        <AccountScreen surface="school" />
      </Suspense>
    </>
  );
}
