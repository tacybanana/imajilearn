"use client";

import { ListIcon, XIcon } from "@phosphor-icons/react";
import { useRef } from "react";
import { DotButton } from "./dot-button";
import { register, sections } from "./content";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme";

export function Nav() {
  const menu = useRef<HTMLDivElement>(null);
  const links = sections.map(([id, label]) => (
    <a key={id} href={`#${id}`} onClick={() => menu.current?.hidePopover()}>
      {label}
    </a>
  ));
  return (
    <header className="nav">
      <a href="#mulai" className="nav-logo" aria-label="ImajiLearn Sekolah, ke atas">
        <Logo /> imajilearn
      </a>
      <nav aria-label="Bagian halaman">{links}</nav>
      <div className="nav-actions">
        <DotButton href="/masuk" plain>
          Masuk
        </DotButton>
        <DotButton href={register}>Daftarkan Sekolah</DotButton>
      </div>
      <ThemeToggle />
      <button type="button" className="nav-menu" popoverTarget="landing-menu" aria-label="Buka menu">
        <ListIcon size={22} aria-hidden />
      </button>
      <div ref={menu} id="landing-menu" className="nav-drawer" popover="auto">
        <button type="button" className="nav-menu" popoverTarget="landing-menu" popoverTargetAction="hide" aria-label="Tutup menu">
          <XIcon size={22} aria-hidden />
        </button>
        {links}
        <DotButton href={register}>Daftarkan Sekolah</DotButton>
        <DotButton href="/masuk" plain>
          Masuk
        </DotButton>
      </div>
    </header>
  );
}
