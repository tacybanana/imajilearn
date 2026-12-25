import type { Metadata } from "next";
import { Page } from "../shell";
import { TimetableWorkspace } from "./timetable";

export const metadata: Metadata = { title: "Jadwal Resmi" };

export default function TimetablePage() {
  return (
    <Page title="Jadwal Resmi">
      <TimetableWorkspace />
    </Page>
  );
}
