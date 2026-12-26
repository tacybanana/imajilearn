"use client";

import { useI18n } from "@imajilearn/ui";
import { BookOpenIcon, CalendarDaysIcon, ClipboardPenLineIcon, HouseIcon, UserRoundIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppControls } from "./app-controls";

const links = [
  { href: "/materi", label: "pwa.materials", Icon: BookOpenIcon },
  { href: "/jadwal", label: "pwa.schedule", Icon: CalendarDaysIcon },
  { href: "/beranda", label: "pwa.home", Icon: HouseIcon },
  { href: "/ujian", label: "pwa.exam", Icon: ClipboardPenLineIcon },
  { href: "/akun", label: "pwa.profile", Icon: UserRoundIcon },
];

/** The studios bring a main element of their own. */
const studios = ["/ujian", "/lkpd", "/bacaan", "/slide", "/lagu", "/visual"];

export function Shell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const Main = studios.includes(pathname) ? "div" : "main";
  return (
    <div className="mobile">
      <a className="skip-link" href="#main">
        {t("pwa.skipContent")}
      </a>
      <Main id={Main === "main" ? "main" : undefined} className="mobile-content" key={pathname}>
        {children}
      </Main>
      <AppControls />
      <nav className="mobile-nav" aria-label={t("pwa.mainNav")}>
        {links.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link key={href} href={href} className={href === "/beranda" ? "is-home" : undefined} aria-current={active ? "page" : undefined}>
              <span className="mobile-nav-icon">
                <Icon size={23} strokeWidth={active ? 2.1 : 1.7} aria-hidden />
              </span>
              <span>{t(label)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function PageTitle({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mobile-title">
      <h1>{title}</h1>
      {children}
    </div>
  );
}
