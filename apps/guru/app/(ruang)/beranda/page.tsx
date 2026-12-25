"use client";

import { PageHeader, useAccount } from "@imajilearn/ui";

export default function HomePage() {
  const { me } = useAccount();
  return <PageHeader title={`Halo, ${me.name}`} />;
}
