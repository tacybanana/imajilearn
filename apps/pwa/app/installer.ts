"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/** Chrome offers installation through this event, which TypeScript does not know yet. */
type InstallEvent = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };

const standalone = "(display-mode: standalone)";
const subscribe = (listener: () => void) => {
  const query = matchMedia(standalone);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};
const isInstalled = () => matchMedia(standalone).matches || ("standalone" in navigator && navigator.standalone === true);

export function useInstaller() {
  const [offer, setOffer] = useState<InstallEvent>();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const opened = useSyncExternalStore(subscribe, isInstalled, () => false);
  useEffect(() => {
    const keep = (event: Event) => {
      event.preventDefault();
      setOffer(event as InstallEvent);
    };
    const done = () => {
      setAccepted(true);
      setOffer(undefined);
    };
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  const install = async () => {
    if (!offer) return;
    // The browser accepts one call per event, so the offer is used up either way.
    setOffer(undefined);
    setBusy(true);
    try {
      if ((await offer.prompt()).outcome === "accepted") setAccepted(true);
    } catch {
      // The menu of the browser still offers installation.
    }
    setBusy(false);
  };
  return { install, offered: offer !== undefined, busy, installed: accepted || opened };
}
