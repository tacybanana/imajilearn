import type { ReactNode } from "react";
import "./class.css";

export default function ClassLayout({ children }: { children: ReactNode }) {
  return <div className="mobile-class">{children}</div>;
}
