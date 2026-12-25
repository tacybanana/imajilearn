import { RequireAccount } from "@imajilearn/ui";
import type { ReactNode } from "react";
import { SchoolFrame } from "./school-frame";
import "./dashboard.css";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAccount>
      <SchoolFrame>{children}</SchoolFrame>
    </RequireAccount>
  );
}
