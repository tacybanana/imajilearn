import type { Metadata } from "next";
import { MobileToolkit } from "./mobile-toolkit";

export const metadata: Metadata = { title: "Toolkit kelas" };

export default function ToolkitPage() {
  return <MobileToolkit />;
}
