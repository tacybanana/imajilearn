"use client";

import type { Role } from "@imajilearn/ui/school";
import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { entryLinks, groupsFor, overview } from "./navigation";

export function SearchDialog({ role, onClose }: { role?: Role; onClose: () => void }) {
  const id = useId();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState(0);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const results = [
    { ...overview, group: "Sekolah" },
    ...groupsFor(role).flatMap(({ title, links }) => links.map((link) => ({ ...link, group: title }))),
    ...entryLinks.map((link) => ({ ...link, group: "Tindakan" })),
  ].filter(({ label, group, keywords }) => words.every((word) => `${label} ${group} ${keywords ?? ""}`.toLowerCase().includes(word)));
  const index = Math.min(chosen, results.length - 1);

  const open = (href: string) => {
    onClose();
    router.push(href);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const result = results[index];
    if (event.nativeEvent.isComposing || !result) return;
    if (event.key === "Enter") open(result.href);
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const next = (index + (event.key === "ArrowDown" ? 1 : results.length - 1)) % results.length;
      setChosen(next);
      list.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else return;
    event.preventDefault();
  };

  return (
    <dialog
      ref={dialog}
      className="search-dialog"
      aria-label="Cari halaman atau tindakan"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div>
        <MagnifyingGlassIcon size={18} aria-hidden />
        <input
          type="text"
          role="combobox"
          aria-label="Cari halaman atau tindakan"
          placeholder="Cari halaman atau tindakan"
          autoComplete="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-expanded={results.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={results.length > 0 ? `${id}-${index}` : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setChosen(0);
          }}
          onKeyDown={onKeyDown}
        />
        <button type="button" className="icon-btn" aria-label="Tutup pencarian" onClick={onClose}>
          <XIcon size={18} aria-hidden />
        </button>
      </div>
      <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Hasil pencarian">
        {results.map(({ href, label, group, icon: ItemIcon }, position) => (
          <li
            key={href}
            id={`${id}-${position}`}
            className="nav-link"
            role="option"
            aria-selected={position === index}
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => setChosen(position)}
            onClick={() => open(href)}
          >
            <ItemIcon size={18} aria-hidden />
            <span>{label}</span>
            <small>{group}</small>
          </li>
        ))}
      </ul>
      <p role="status">{results.length === 0 && "Tidak ada hasil"}</p>
    </dialog>
  );
}
