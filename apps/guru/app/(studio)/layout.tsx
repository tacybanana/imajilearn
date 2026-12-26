import { RequireAccount } from "@imajilearn/ui";
import type { ReactNode } from "react";

/** Studios open in a tab of their own, without the sidebar. */
export default function StudioLayout({ children }: { children: ReactNode }) {
  return <RequireAccount>{children}</RequireAccount>;
}
