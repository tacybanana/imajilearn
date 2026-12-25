"use client";

import { ErrorNotice, signOut, useAccount, useAction } from "@imajilearn/ui";
import { roleLabel } from "@imajilearn/ui/school";
import { ArrowsDownUpIcon, BuildingsIcon, CaretRightIcon, CheckIcon, ListIcon, MagnifyingGlassIcon, SidebarSimpleIcon, SignOutIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useEffect, useEffectEvent, useId, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { DarkMark } from "../brand";
import { canOpen, entryLinks, groupsFor, isCurrent, overview, settings, type NavGroup, type NavLink } from "./navigation";
import { useSession } from "./school-frame";
import { SearchDialog } from "./search-dialog";

const never = () => () => {};

function Shortcut({ value }: { value: string }) {
  const mac = useSyncExternalStore(never, () => /Mac|iPhone|iPad/.test(navigator.userAgent), () => false);
  return <kbd aria-hidden>{mac ? `⌘${value}` : `Ctrl ${value}`}</kbd>;
}

function Item({ link: { href, label, icon: ItemIcon, shortcut }, onNavigate }: { link: NavLink; onNavigate?: (event: MouseEvent<HTMLElement>) => void }) {
  const current = isCurrent(usePathname(), href);
  return (
    <Link className="nav-link" href={href} aria-current={current ? "page" : undefined} aria-keyshortcuts={shortcut && `Meta+${shortcut} Control+${shortcut}`} onClick={onNavigate}>
      <ItemIcon size={18} weight={current ? "duotone" : "regular"} aria-hidden />
      <span>{label}</span>
      {shortcut && <Shortcut value={shortcut} />}
    </Link>
  );
}

function Group({ group: { title, icon: GroupIcon, links }, onNavigate }: { group: NavGroup; onNavigate?: () => void }) {
  const id = useId();
  const pathname = usePathname();
  const active = links.some((link) => isCurrent(pathname, link.href));
  const [open, setOpen] = useState(active);
  return (
    <section>
      <button type="button" className="nav-link" aria-expanded={open} aria-controls={id} data-active={active || undefined} onClick={() => setOpen(!open)}>
        <GroupIcon size={18} aria-hidden />
        <span>{title}</span>
        <CaretRightIcon className="nav-caret" size={14} aria-hidden />
      </button>
      <div id={id} className="nav-fold" data-open={open} inert={!open}>
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <Item link={link} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Switcher({ onNavigate }: { onNavigate?: () => void }) {
  const id = useId();
  const { school } = useSession();
  const name = school?.name ?? "ImajiLearn Sekolah";
  const mark = (
    <span className="switcher-mark" aria-hidden>
      {school ? school.name.trim().charAt(0).toUpperCase() : <BuildingsIcon size={18} weight="duotone" />}
    </span>
  );
  const follow = (event: MouseEvent<HTMLElement>) => {
    event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
    onNavigate?.();
  };
  return (
    <div className="switcher">
      <button type="button" popoverTarget={id}>
        {mark}
        <span>
          <strong title={name}>{name}</strong>
          <small>{school ? `${school.academicYear}/${school.academicYear + 1}, semester ${school.semester}` : "Belum ada sekolah"}</small>
        </span>
        <ArrowsDownUpIcon size={16} aria-hidden />
      </button>
      {/* The sidebar always starts at the corner of the window, so the menu needs no anchor. */}
      <div className="switcher-menu" id={id} popover="auto">
        {school && (
          <Link className="nav-link" href="/beranda" aria-label={`${school.name}, sekolah aktif`} onClick={follow}>
            {mark}
            <span>{school.name}</span>
            <CheckIcon size={16} aria-hidden />
          </Link>
        )}
        {entryLinks.map((link) => (
          <Item key={link.href} link={link} onNavigate={follow} />
        ))}
      </div>
    </div>
  );
}

function Sidebar({ onSearch, onNavigate }: { onSearch: () => void; onNavigate?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { me } = useAccount();
  const { school } = useSession();
  const { run, busy, error } = useAction();
  return (
    <>
      <Switcher onNavigate={onNavigate} />
      <nav aria-label="Navigasi utama">
        <button type="button" className="nav-link" aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K" onClick={onSearch}>
          <MagnifyingGlassIcon size={18} aria-hidden />
          <span>Cari</span>
          <Shortcut value="K" />
        </button>
        <Item link={overview} onNavigate={onNavigate} />
        {groupsFor(school?.role).map((group) => (
          // A new page opens its own group again, and so does a role that adds the current page to it.
          <Group key={`${pathname}:${school?.role}:${group.title}`} group={group} onNavigate={onNavigate} />
        ))}
      </nav>
      <div className="sidebar-foot">
        <ErrorNotice error={error} />
        <button type="button" className="nav-link" disabled={busy} onClick={() => run(signOut).then((ok) => ok && router.replace("/masuk"))}>
          <SignOutIcon size={18} aria-hidden />
          <span>Keluar</span>
          <small title={me.name}>
            {me.name}
            {school && `, ${roleLabel[school.role]}`}
          </small>
        </button>
      </div>
    </>
  );
}

type ShellValue = { sidebarId: string; collapsed: boolean; toggle: () => void; openMenu: () => void };
const ShellContext = createContext<ShellValue | null>(null);

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const sidebarId = useId();
  const [collapsed, setCollapsed] = useState(false);
  const [searching, setSearching] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const role = useSession().school?.role;
  const closeMenu = () => drawer.current?.close();
  const search = () => {
    closeMenu();
    setSearching(true);
  };
  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || (key !== "k" && key !== ",")) return;
    event.preventDefault();
    if (event.repeat) return;
    if (key === "k" && searching) return setSearching(false);
    // Another open dialog may hold unsaved input. The menu does not.
    if ([...document.querySelectorAll("dialog[open]")].some((dialog) => dialog !== drawer.current)) return;
    if (key === "k") return search();
    if (!canOpen(settings, role)) return;
    closeMenu();
    router.push(settings.href);
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onShortcut(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
  return (
    <ShellContext value={{ sidebarId, collapsed, toggle: () => setCollapsed(!collapsed), openMenu: () => drawer.current?.showModal() }}>
      <div className="shell" data-collapsed={collapsed}>
        <a className="skip-link" href="#isi">
          Langsung ke isi
        </a>
        <aside className="sidebar" id={sidebarId}>
          <div>
            <Sidebar onSearch={search} />
          </div>
        </aside>
        <dialog className="drawer" ref={drawer} aria-label="Menu" onClick={(event) => event.target === event.currentTarget && closeMenu()}>
          <Sidebar onSearch={search} onNavigate={closeMenu} />
          <button type="button" className="icon-btn drawer-close" aria-label="Tutup menu" onClick={closeMenu}>
            <XIcon size={20} aria-hidden />
          </button>
        </dialog>
        {children}
      </div>
      {searching && <SearchDialog role={role} onClose={() => setSearching(false)} />}
    </ShellContext>
  );
}

/** One dashboard page: the top bar with its title, then the content. */
export function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const shell = use(ShellContext);
  const { school } = useSession();
  if (!shell) throw new Error("Page must be used inside Shell");
  const { collapsed } = shell;
  return (
    <div className="shell-body">
      <header className="topbar">
        <button type="button" className="icon-btn menu-btn" aria-label="Buka menu" aria-haspopup="dialog" onClick={shell.openMenu}>
          <ListIcon size={20} aria-hidden />
        </button>
        <button
          type="button"
          className="icon-btn collapse-btn"
          aria-label={collapsed ? "Tampilkan sidebar" : "Sembunyikan sidebar"}
          aria-expanded={!collapsed}
          aria-controls={shell.sidebarId}
          onClick={shell.toggle}
        >
          <SidebarSimpleIcon size={20} weight={collapsed ? "regular" : "duotone"} aria-hidden />
        </button>
        <DarkMark size={34} />
        <div className="crumbs">
          <Link href="/beranda">{school?.name ?? "ImajiLearn Sekolah"}</Link>
          <span aria-hidden>/</span>
          <h1>{title}</h1>
        </div>
        {actions && <div className="actions">{actions}</div>}
      </header>
      <main id="isi" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
