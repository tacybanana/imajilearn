"use client";

import { ListIcon, SignOutIcon, XIcon, type Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { signOut, useAccount } from "./account";
import { useAction } from "./hooks";

export type NavItem = { href: string; label: string; icon: Icon };
export type NavGroup = { label?: string; items: NavItem[] };

const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

function Navigation({ brand, groups, context, onNavigate }: { brand: ReactNode; groups: NavGroup[]; context?: ReactNode; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { me } = useAccount();
  const { run, busy } = useAction();
  return (
    <>
      <div className="nav-brand">{brand}</div>
      {context}
      <nav aria-label="Menu utama">
        {groups.map((group, index) => (
          <div className="nav-group" key={group.label ?? index}>
            {group.label && <p>{group.label}</p>}
            {group.items.map(({ href, label, icon: ItemIcon }) => (
              <Link key={href} href={href} onClick={onNavigate} aria-current={isCurrent(pathname, href) ? "page" : undefined}>
                <ItemIcon size={20} weight={isCurrent(pathname, href) ? "fill" : "regular"} aria-hidden />
                {label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="nav-account">
        <Link href="/akun" onClick={onNavigate}>
          <strong>{me.name}</strong>
          <span>{me.email}</span>
        </Link>
        <button type="button" className="icon-btn" aria-label="Keluar" title="Keluar" disabled={busy} onClick={() => run(signOut).then((ok) => ok && router.replace("/masuk"))}>
          <SignOutIcon size={20} aria-hidden />
        </button>
      </div>
    </>
  );
}

/** Sidebar on wide screens, and the same navigation in a drawer on narrow ones. */
export function Shell({ brand, groups, context, children }: { brand: ReactNode; groups: NavGroup[]; context?: ReactNode; children: ReactNode }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  useEffect(() => drawer.current?.close(), [pathname]);
  const navigation = <Navigation brand={brand} groups={groups} context={context} onNavigate={() => drawer.current?.close()} />;
  return (
    <div className="shell">
      <aside className="sidebar">{navigation}</aside>
      <div className="topbar">
        <button type="button" className="icon-btn" aria-label="Buka menu" onClick={() => drawer.current?.showModal()}>
          <ListIcon size={24} aria-hidden />
        </button>
        {brand}
      </div>
      <dialog className="drawer" ref={drawer} aria-label="Menu" onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}>
        <div className="drawer-body">
          <button type="button" className="icon-btn drawer-close" aria-label="Tutup menu" onClick={() => drawer.current?.close()}>
            <XIcon size={20} aria-hidden />
          </button>
          {navigation}
        </div>
      </dialog>
      <main className="content">{children}</main>
    </div>
  );
}

export function PageHeader({ title, meta, children }: { title: string; meta?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {meta && <p>{meta}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}
