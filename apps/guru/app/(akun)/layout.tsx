"use client";

import { useI18n } from "@imajilearn/ui";
import { Suspense, type ReactNode } from "react";
import { BrandLink, LanguageSwitcher } from "../brand";
import { Mascot } from "../mascot";

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <>
      <a className="skip-link" href="#main">
        {t("skip")}
      </a>
      <header className="auth-header">
        <BrandLink href="/" />
        <LanguageSwitcher />
      </header>
      <main id="main" className="auth-page">
        <div className="auth-art" aria-hidden>
          <Mascot kind="book" />
          <Mascot kind="pencil" mood="think" />
        </div>
        <section className="auth-card">
          <Suspense>{children}</Suspense>
        </section>
      </main>
    </>
  );
}
