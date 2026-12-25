"use client";

import { useI18n } from "@imajilearn/ui";
import { DownloadIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Mascot } from "../mascot";

const pwa = process.env.NEXT_PUBLIC_PWA_URL;
const seenKey = "imajilearn:install-invitation";

/** Offers the phone app once per visit. It needs the public address of the PWA, so it stays away until that is configured. */
export function InstallCard() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!pwa || window.matchMedia("(display-mode: standalone)").matches) return;
    try {
      if (sessionStorage.getItem(seenKey)) return;
    } catch {
      // Private browsing can block storage, and the card then shows on each visit.
    }
    const timer = setTimeout(() => setOpen(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  function close() {
    try {
      sessionStorage.setItem(seenKey, "1");
    } catch {
      // Closing still works without storage.
    }
    setOpen(false);
  }

  if (!open) return null;
  return (
    <aside aria-label={t("landing.installTitle")} className="landing-install">
      <Mascot kind="book" />
      <div className="landing-install-intro">
        <h2>{t("landing.installTitle")}</h2>
        <p>{t("landing.installHint")}</p>
      </div>
      <div className="landing-install-actions">
        <a className="landing-button" href={`${pwa}/app/instal`} onClick={close}>
          <DownloadIcon size={16} aria-hidden />
          {t("landing.install")}
        </a>
        <button type="button" onClick={close}>
          {t("landing.later")}
        </button>
      </div>
    </aside>
  );
}
