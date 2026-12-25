import { Suspense } from "react";
import { Members } from "./members";

export default function MembersPage() {
  return (
    <Suspense>
      <Members />
    </Suspense>
  );
}
