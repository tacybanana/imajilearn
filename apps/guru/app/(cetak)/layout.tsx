import { RequireAccount } from "@imajilearn/ui";
import type { ReactNode } from "react";
import "../classwork/classwork.css";
import "./print.css";

export default function PrintLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAccount>
      <main className="classwork print">{children}</main>
    </RequireAccount>
  );
}
