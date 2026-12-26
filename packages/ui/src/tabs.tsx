"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ComponentType } from "react";

export type Tab = { id: string; label: string; icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }> };

/** The open tab lives in the address, so a reload or a shared link keeps it. */
export function useTab(tabs: Tab[], fallback = tabs[0]!.id) {
  const wanted = useSearchParams().get("tab");
  return tabs.some((tab) => tab.id === wanted) ? wanted! : fallback;
}

export function Tabs({ tabs, current, label }: { tabs: Tab[]; current: string; label: string }) {
  return (
    <nav className="tabs" aria-label={label}>
      {tabs.map(({ id, label: name, icon: TabIcon }) => (
        <Link key={id} href={`?tab=${id}`} replace scroll={false} aria-current={id === current ? "page" : undefined}>
          <TabIcon size={20} aria-hidden />
          {name}
        </Link>
      ))}
    </nav>
  );
}
