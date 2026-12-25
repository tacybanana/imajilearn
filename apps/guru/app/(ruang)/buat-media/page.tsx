import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateMedia } from "./create-media";

export const metadata: Metadata = { title: "Buat media" };

export default function CreateMediaPage() {
  return (
    <Suspense>
      <CreateMedia />
    </Suspense>
  );
}
