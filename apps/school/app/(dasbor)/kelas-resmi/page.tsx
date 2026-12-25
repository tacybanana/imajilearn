import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "../shell";
import { OfficialClasses } from "./official-classes";

export const metadata: Metadata = { title: "Kelas Resmi" };

export default function OfficialClassesPage() {
  return (
    <Page title="Kelas Resmi">
      <Suspense>
        <OfficialClasses />
      </Suspense>
    </Page>
  );
}
