"use client";

import { LanguageSwitcher } from "@guru/brand";
import { useI18n } from "@imajilearn/ui";
import { DownloadIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useInstaller } from "../installer";

const never = () => () => {};
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function Install() {
  const { t } = useI18n();
  const { install, offered, busy, installed } = useInstaller();
  const apple = useSyncExternalStore(never, isApple, () => false);
  return (
    <main className="install-page">
      <Image src="/app/icons/imajilearn-192.png" width={72} height={72} alt="" unoptimized priority />
      <LanguageSwitcher />
      <h1>{t(installed ? "pwa.installed" : "pwa.installTitle")}</h1>
      {!installed &&
        (offered || busy ? (
          <button type="button" className="btn btn-primary" onClick={install} disabled={busy}>
            <DownloadIcon size={18} aria-hidden />
            {t(busy ? "pwa.installPending" : "pwa.install")}
          </button>
        ) : (
          <p>{t(apple ? "pwa.installSafari" : "pwa.installBrowser")}</p>
        ))}
      <Link className={installed ? "btn btn-primary" : "btn"} href="/beranda">
        {t("pwa.openApp")}
      </Link>
    </main>
  );
}
