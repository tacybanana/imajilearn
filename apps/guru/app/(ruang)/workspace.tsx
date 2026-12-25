"use client";

import { signOut, useAccount, useAction, useI18n } from "@imajilearn/ui";
import {
  BookOpenTextIcon,
  CalendarDaysIcon,
  ClipboardCheckIcon,
  CreditCardIcon,
  GraduationCapIcon,
  HouseIcon,
  LogOutIcon,
  MenuIcon,
  SparklesIcon,
  UserRoundIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { BrandLink, LanguageSwitcher } from "../brand";
import { useMySchool } from "../classwork/my-school";
import { useSidebar } from "./sidebar";

const links = [
  { href: "/beranda", label: "nav.home", Icon: HouseIcon },
  { href: "/buat-media", label: "nav.media", Icon: SparklesIcon, within: ["/materi"] },
  { href: "/jadwal", label: "nav.schedule", Icon: CalendarDaysIcon },
  { href: "/kelas", label: "nav.classesGrades", Icon: GraduationCapIcon, within: ["/nilai", "/ruang-kelas", "/jurnal", "/toolkit"] },
];

export function Workspace({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { collapsed, setCollapsed } = useSidebar(pathname);
  return (
    <div className={`workspace${collapsed ? " is-collapsed" : ""}`}>
      <a className="skip-link" href="#main">
        {t("skip")}
      </a>
      <header className="workspace-header">
        <div className="workspace-brand">
          <button
            type="button"
            className="menu-toggle"
            aria-label={t(collapsed ? "nav.menuOpen" : "nav.menuCollapse")}
            aria-expanded={!collapsed}
            aria-controls="sidebar"
            onClick={() => setCollapsed(!collapsed)}
          >
            <MenuIcon size={24} aria-hidden />
          </button>
          <BrandLink href="/beranda" />
        </div>
        <div className="workspace-actions">
          <LanguageSwitcher />
          <AccountMenu key={pathname} />
        </div>
      </header>
      {!collapsed && <button type="button" className="sidebar-dismiss" aria-label={t("nav.menuClose")} onClick={() => setCollapsed(true)} />}
      <aside id="sidebar" className="workspace-sidebar">
        <nav aria-label={t("nav.navigation")}>
          {links.map(({ href, label, Icon, within = [] }) => (
            <Link
              key={href}
              href={href}
              aria-current={[href, ...within].some((path) => pathname.startsWith(path)) ? "page" : undefined}
              title={collapsed ? t(label) : undefined}
              aria-label={t(label)}
            >
              <Icon size={23} aria-hidden />
              <span>{t(label)}</span>
            </Link>
          ))}
        </nav>
      </aside>
      <main id="main" className="workspace-main">
        {children}
      </main>
    </div>
  );
}

const initial = (name: string) => name.trim().charAt(0).toLocaleUpperCase("id");

/** A native details element, closed again by Escape, by an outside click and by leaving it with the keyboard. */
function AccountMenu() {
  const { t } = useI18n();
  const { me } = useAccount();
  const router = useRouter();
  const { run, busy } = useAction();
  const { data: school } = useMySchool();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: Event) => {
      if (event.type === "keydown" ? (event as KeyboardEvent).key === "Escape" : !menu.current?.contains(event.target as Node)) menu.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  return (
    <details
      className="account-menu"
      ref={menu}
      onBlur={(event) => event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && event.currentTarget.removeAttribute("open")}
    >
      <summary aria-label={t("nav.accountMenu", { name: me.name })}>
        <span className="account-circle" aria-hidden>
          {initial(me.name)}
        </span>
        <span className="account-name">{me.name}</span>
      </summary>
      <div className="account-options">
        <div className="account-identity">
          <span className="account-circle" aria-hidden>
            {initial(me.name)}
          </span>
          <div>
            <strong>{me.name}</strong>
            <span>{me.email}</span>
          </div>
        </div>
        <Link href="/akun">
          <UserRoundIcon size={20} aria-hidden />
          {t("nav.profile")}
        </Link>
        <Link href="/langganan">
          <CreditCardIcon size={20} aria-hidden />
          {t("nav.plan")}
        </Link>
        {school && (
          <>
            <Link href="/supervisi">
              <ClipboardCheckIcon size={20} aria-hidden />
              {t("nav.supervision")}
            </Link>
            <Link href="/pustaka">
              <BookOpenTextIcon size={20} aria-hidden />
              {t("nav.library")}
            </Link>
          </>
        )}
        <button type="button" disabled={busy} onClick={() => run(signOut).then((ok) => ok && router.replace("/masuk"))}>
          <LogOutIcon size={20} aria-hidden />
          {t(busy ? "logoutPending" : "logout")}
        </button>
      </div>
    </details>
  );
}
