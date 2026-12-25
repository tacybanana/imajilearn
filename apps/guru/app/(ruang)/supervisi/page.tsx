import type { Metadata } from "next";
import { MySupervision } from "./my-supervision";

export const metadata: Metadata = { title: "Supervisi" };

export default function SupervisionPage() {
  return (
    <div className="stack">
      <h1>Supervisi</h1>
      <MySupervision />
    </div>
  );
}
