"use client";

import { useI18n } from "@imajilearn/ui";
import { SendIcon } from "lucide-react";
import Link from "next/link";

type Props = { source: "EXAM" | "LKPD" | "MATERIAL"; id: string; kind?: string; mediaId?: string; className?: string; size?: number };

/** Opens Ruang Kelas with this content already picked. */
export function ShareLink({ source, id, kind, mediaId, className = "btn", size = 17 }: Props) {
  const { t } = useI18n();
  const query = new URLSearchParams({ bagikan: source, sumber: id, ...(kind && { media: kind }), ...(mediaId && { hasil: mediaId }) });
  return (
    <Link href={`/ruang-kelas?${query}`} className={className}>
      <SendIcon size={size} aria-hidden />
      {t("studio.shareClassroom")}
    </Link>
  );
}
