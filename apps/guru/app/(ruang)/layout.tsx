"use client";

import { RequireAccount, Shell, type NavGroup } from "@imajilearn/ui";
import { HouseIcon, UserCircleIcon } from "@phosphor-icons/react";
import { Wordmark } from "../brand";

const groups: NavGroup[] = [
  {
    items: [
      { href: "/beranda", label: "Beranda", icon: HouseIcon },
      { href: "/akun", label: "Akun", icon: UserCircleIcon },
    ],
  },
];

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAccount>
      <Shell brand={<Wordmark width={136} />} groups={groups}>
        {children}
      </Shell>
    </RequireAccount>
  );
}
