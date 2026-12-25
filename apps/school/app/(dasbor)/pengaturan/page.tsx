import type { Metadata } from "next";
import { AdminOnly } from "../school-frame";
import { Page } from "../shell";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Pengaturan" };

export default function SettingsPage() {
  return (
    <Page title="Pengaturan">
      <AdminOnly>
        <SettingsForm />
      </AdminOnly>
    </Page>
  );
}
