import type { ReactNode } from "react";
import "./studio.css";

export default function StudioLayout({ children }: { children: ReactNode }) {
  return <div className="mobile-studio">{children}</div>;
}
