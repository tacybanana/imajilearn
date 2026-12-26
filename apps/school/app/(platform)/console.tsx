"use client";

import { BuildingsIcon, EyeIcon, GraduationCapIcon, ListIcon, NotebookIcon, PulseIcon, ShieldCheckIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { DarkMark } from "../brand";

const links = [{ href: "/super-admin/operasional", label: "Operasional", icon: PulseIcon }];

function Menu({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <>
      <Link className="console-brand" href="/super-admin/operasional" onClick={onNavigate}>
        <DarkMark size={32} />
        <strong>ImajiLearn</strong>
      </Link>
      <nav className="console-nav" aria-label="Navigasi super admin">
        <ul>
          {links.map(({ href, label, icon: LinkIcon }) => (
            <li key={href}>
              <Link href={href} aria-current={href === pathname ? "page" : undefined} onClick={onNavigate}>
                <LinkIcon size={18} aria-hidden />
                <span>{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

/** The frame of the Super Admin console. */
export function Console({ title, subtitle, guruUrl, children }: { title: string; subtitle: string; guruUrl: string; children: ReactNode }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();
  const portals = [
    { label: "Dashboard Sekolah", href: "/beranda", icon: BuildingsIcon },
    { label: "Aplikasi Guru", href: guruUrl, icon: NotebookIcon },
    { label: "Portal Murid", href: `${guruUrl}/ruang`, icon: GraduationCapIcon },
  ];
  return (
    <div className="console">
      <a className="skip-link" href="#isi">
        Langsung ke isi
      </a>
      <aside className="console-sidebar">
        <Menu />
      </aside>
      <dialog ref={drawer} className="console-drawer" aria-label="Menu super admin" onClick={(event) => event.target === event.currentTarget && close()}>
        <Menu onNavigate={close} />
        <button type="button" className="console-icon console-drawer-close" aria-label="Tutup menu" onClick={close}>
          <XIcon size={20} aria-hidden />
        </button>
      </dialog>
      <div className="console-body">
        <header className="console-topbar">
          <button type="button" className="console-icon console-menu" aria-label="Buka menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
            <ListIcon size={20} aria-hidden />
          </button>
          <span className="console-role">
            <ShieldCheckIcon size={15} aria-hidden />
            SUPER ADMIN
          </span>
          <h1>{title}</h1>
        </header>
        <nav className="console-portals" aria-label="Buka portal">
          <span>
            <EyeIcon size={16} aria-hidden />
            Pratinjau
          </span>
          {portals.map(({ label, href, icon: PortalIcon }) => (
            <a key={label} className="console-btn" href={href} target="_blank" rel="noopener noreferrer">
              <PortalIcon size={17} aria-hidden />
              {label}
              <span className="sr-only"> (tab baru)</span>
            </a>
          ))}
        </nav>
        <main className="console-main" id="isi" tabIndex={-1}>
          <p className="console-muted">{subtitle}</p>
          {children}
        </main>
      </div>
    </div>
  );
}
