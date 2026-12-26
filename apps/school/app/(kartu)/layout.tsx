import { CardPage } from "@imajilearn/ui/auth";
import { Suspense, type ReactNode } from "react";

export default function CardLayout({ children }: { children: ReactNode }) {
  return (
    <CardPage>
      <Suspense>{children}</Suspense>
    </CardPage>
  );
}
