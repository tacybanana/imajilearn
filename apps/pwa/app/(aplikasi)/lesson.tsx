"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import { CheckIcon, NotebookPenIcon, ShuffleIcon } from "lucide-react";
import Link from "next/link";

/** Whether a lesson has a journal entry, and the button that opens it. */
export function LessonActions({ slot, recorded, onOpen }: { slot: Schemas["Slot"]; recorded: boolean; onOpen: () => void }) {
  const { t } = useI18n();
  const action = t(recorded ? "pwa.viewLog" : "pwa.startClass");
  return (
    <div className="lesson-log">
      <span className={recorded ? "lesson-badge" : "lesson-badge is-open"}>
        {recorded && <CheckIcon size={14} aria-hidden />}
        {t(recorded ? "pwa.logged" : "pwa.notLogged")}
      </span>
      <button
        type="button"
        className={recorded ? "is-done" : undefined}
        aria-label={`${action} ${t("pwa.classLessonLabel", { lesson: slot.subject, className: slot.className })}`}
        onClick={onOpen}
      >
        {action}
      </button>
    </div>
  );
}

const pages = [
  { href: "/absensi", label: "pwa.attendance" },
  { href: "/jurnal", label: "pwa.journal" },
  { href: "/catatan", label: "pwa.quickNotes" },
];

export function AgendaLinks({ toolkit }: { toolkit?: boolean }) {
  const { t } = useI18n();
  return (
    <nav className="agenda-links" aria-label={t(toolkit ? "pwa.agendaNav" : "pwa.attendanceNav")}>
      {pages.map(({ href, label }) => (
        <Link key={href} href={href}>
          {toolkit && <NotebookPenIcon size={18} aria-hidden />}
          {t(label)}
        </Link>
      ))}
      {toolkit && (
        <Link href="/toolkit">
          <ShuffleIcon size={18} aria-hidden />
          {t("pwa.toolkit")}
        </Link>
      )}
    </nav>
  );
}
