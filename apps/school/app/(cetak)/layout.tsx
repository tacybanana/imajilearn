import { RequireAccount } from "@imajilearn/ui";
import type { ReactNode } from "react";

/** Print sheets stand alone, without the dashboard around them. */
export default function PrintLayout({ children }: { children: ReactNode }) {
  return <RequireAccount>{children}</RequireAccount>;
}
