import type { Metadata } from "next";
import { Install } from "./install";

export const metadata: Metadata = { title: "Instal ImajiLearn" };

export default function InstallPage() {
  return <Install />;
}
