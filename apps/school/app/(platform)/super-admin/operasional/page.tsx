import type { Metadata } from "next";
import { Operations } from "./operations";

export const metadata: Metadata = { title: { absolute: "Super Admin — ImajiLearn" }, robots: { index: false } };

export default function OperationsPage() {
  return <Operations />;
}
