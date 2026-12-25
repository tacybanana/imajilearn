"use client";

import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { useSyncExternalStore } from "react";

const key = "imajilearn.landing.theme";
const changed = "landing-theme";

function subscribe(update: () => void) {
  addEventListener(changed, update);
  addEventListener("storage", update);
  return () => {
    removeEventListener(changed, update);
    removeEventListener("storage", update);
  };
}

const useTheme = () =>
  useSyncExternalStore(
    subscribe,
    () => (localStorage.getItem(key) === "light" ? "light" : "dark"),
    () => "dark",
  );

export function ThemeRoot({ children }: { children: React.ReactNode }) {
  return (
    <div className="landing" data-theme={useTheme()}>
      {children}
    </div>
  );
}

/** The label names the theme a press switches to. */
export function ThemeToggle() {
  const next = useTheme() === "dark" ? "light" : "dark";
  const label = next === "light" ? "Terang" : "Gelap";
  const Icon = next === "light" ? SunIcon : MoonIcon;
  const change = () => {
    localStorage.setItem(key, next);
    dispatchEvent(new Event(changed));
  };
  return (
    <button type="button" className="theme-toggle" aria-label={`Mode ${label}`} onClick={change}>
      <Icon size={16} weight="bold" aria-hidden /> {label}
    </button>
  );
}
