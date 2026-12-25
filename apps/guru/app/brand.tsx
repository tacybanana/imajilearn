"use client";

import { LanguageSwitcher as Switcher, useI18n } from "@imajilearn/ui";
import { LanguagesIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export function BrandLink({ href, className = "brand", mark = 52, wordmark = 153 }: { href: string; className?: string; mark?: number; wordmark?: number }) {
  const { t } = useI18n();
  return (
    <Link href={href} className={className} aria-label={t("nav.brandHome")}>
      <Image src="/brand/imajilearn-mark.svg" alt="" width={mark} height={mark} priority />
      <Image src="/brand/imajilearn-wordmark.svg" alt="" width={wordmark} height={Math.round(wordmark * 0.2154)} className="brand-wordmark" priority />
    </Link>
  );
}

export function LanguageSwitcher({ className }: { className?: string }) {
  return <Switcher className={className} icon={<LanguagesIcon size={17} aria-hidden />} />;
}
