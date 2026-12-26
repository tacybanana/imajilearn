import { RequireAccount } from "@imajilearn/ui";
import type { ReactNode } from "react";
import "./console.css";

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return <RequireAccount>{children}</RequireAccount>;
}
