import type { ReactNode } from "react";
import "./material.css";

export default function MaterialLayout({ children }: { children: ReactNode }) {
  return <div className="mobile-material">{children}</div>;
}
