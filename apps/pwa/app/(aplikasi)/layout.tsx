import { RequireAccount } from "@imajilearn/ui";
import type { ReactNode } from "react";
import { Shell } from "./shell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAccount>
      <Shell>{children}</Shell>
    </RequireAccount>
  );
}
