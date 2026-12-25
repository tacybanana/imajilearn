import { RequireAccount } from "@imajilearn/ui";
import type { ReactNode } from "react";
import "../classwork/classwork.css";
import { Workspace } from "./workspace";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAccount>
      <Workspace>{children}</Workspace>
    </RequireAccount>
  );
}
