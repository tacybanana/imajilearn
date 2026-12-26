"use client";

import { LanguageSwitcher } from "@guru/brand";
import { Mascot } from "@guru/mascot";
import Image from "next/image";
import { Suspense, type ReactNode } from "react";

export default function SignInLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mobile-entry">
      <header>
        <Image src="/app/brand/imajilearn-wordmark.svg" width={155} height={34} alt="ImajiLearn" priority unoptimized />
        <LanguageSwitcher />
      </header>
      <div className="entry-characters" aria-hidden>
        <Mascot kind="book" />
        <Mascot kind="pencil" mood="think" />
      </div>
      <Suspense>{children}</Suspense>
    </main>
  );
}
