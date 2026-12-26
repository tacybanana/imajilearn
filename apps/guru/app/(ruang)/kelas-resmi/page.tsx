import type { Metadata } from "next";
import { Suspense } from "react";
import { AssignedClasses } from "./assigned-classes";

export const metadata: Metadata = { title: "Kelas Resmi" };

export default function AssignedClassesPage() {
  return (
    <div className="stack">
      <h1>Kelas Resmi</h1>
      <Suspense>
        <AssignedClasses />
      </Suspense>
    </div>
  );
}
