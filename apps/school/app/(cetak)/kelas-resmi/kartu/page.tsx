import type { Metadata } from "next";
import { Suspense } from "react";
import { Cards } from "./cards";
import "./cards.css";

export const metadata: Metadata = { title: "Kartu presensi" };

export default function CardsPage() {
  return (
    <Suspense>
      <Cards />
    </Suspense>
  );
}
