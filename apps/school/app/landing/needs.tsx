"use client";

import { ArrowRightIcon, BankIcon, BookOpenIcon, FireSimpleIcon, GraduationCapIcon, HandbagSimpleIcon, StarIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { type KeyboardEvent, useRef, useState } from "react";
import { needs, register } from "./content";

const icons = [BankIcon, FireSimpleIcon, BookOpenIcon, StarIcon, HandbagSimpleIcon, GraduationCapIcon];

/** The tab line fills in eight seconds and then opens the next tab. Hover, focus and a manual pick hold it. */
export function Needs() {
  const [active, setActive] = useState(0);
  const [held, setHeld] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);
  const { school, role, count, unit, detail, need } = needs[active]!;

  function onKeyDown(event: KeyboardEvent) {
    const last = needs.length - 1;
    const target = { ArrowRight: active === last ? 0 : active + 1, ArrowLeft: active ? active - 1 : last, Home: 0, End: last }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setActive(target);
    (tabs.current!.children[target] as HTMLElement).focus();
  }

  return (
    <div className="needs" data-held={held || undefined}>
      <div className="needs-tabs" role="tablist" aria-label="Sekolah contoh" ref={tabs} onKeyDown={onKeyDown}>
        {needs.map(({ school: name }, index) => {
          const Icon = icons[index]!;
          return (
            <button
              key={name}
              type="button"
              role="tab"
              id={`need-${index}`}
              aria-selected={index === active}
              aria-controls="need-panel"
              tabIndex={index === active ? 0 : -1}
              onClick={() => {
                setActive(index);
                setHeld(true);
              }}
            >
              <Icon size={24} weight="fill" aria-hidden />
              <span>{name}</span>
              {index === active && <i onAnimationEnd={() => setActive((active + 1) % needs.length)} />}
            </button>
          );
        })}
      </div>
      <div className="needs-panel" role="tabpanel" id="need-panel" aria-labelledby={`need-${active}`} key={active}>
        <div>
          <code>
            0{active + 1} <span>|</span> 0{needs.length}
          </code>
          <p>
            <strong>{count}</strong>
            {unit}
          </p>
          <small>{detail}</small>
        </div>
        <figure>
          <blockquote>“{need}”</blockquote>
          <figcaption>
            <span>
              {role}
              <small>{school} · sekolah contoh</small>
            </span>
            <Link href={register}>
              Daftarkan sekolah <ArrowRightIcon size={14} aria-hidden />
            </Link>
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
