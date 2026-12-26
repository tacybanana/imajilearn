"use client";

import { useI18n } from "@imajilearn/ui";
import { useEffect, useRef, useState } from "react";
import { useInstaller } from "../installer";

/** Registers the service worker, and offers to install the app or to load a new version of it. */
export function AppControls() {
  const { t } = useI18n();
  const { install, offered } = useInstaller();
  const [waiting, setWaiting] = useState<ServiceWorker>();
  const [failed, setFailed] = useState(false);
  const requested = useRef(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !isSecureContext || process.env.NODE_ENV !== "production") return;
    const stop = new AbortController();
    const { signal } = stop;
    navigator.serviceWorker.addEventListener("controllerchange", () => requested.current && location.reload(), { signal });
    navigator.serviceWorker.register("/app/sw.js", { scope: "/app/", updateViaCache: "none" }).then(
      (registration) => {
        if (signal.aborted) return;
        const check = () => !signal.aborted && setWaiting(registration.waiting ?? undefined);
        check();
        registration.addEventListener("updatefound", () => registration.installing?.addEventListener("statechange", check, { signal }), { signal });
      },
      () => !signal.aborted && setFailed(true),
    );
    return () => stop.abort();
  }, []);
  if (!offered && !waiting && !failed) return null;
  return (
    <div className="mobile-controls">
      {offered && (
        <button type="button" className="btn btn-block" onClick={install}>
          {t("pwa.installAction")}
        </button>
      )}
      {waiting && (
        <button
          type="button"
          className="btn btn-block"
          onClick={() => {
            requested.current = true;
            waiting.postMessage({ type: "ACTIVATE_UPDATE" });
          }}
        >
          {t("pwa.updateApp")}
        </button>
      )}
      {failed && <p role="status">{t("pwa.offlineUnavailable")}</p>}
    </div>
  );
}
