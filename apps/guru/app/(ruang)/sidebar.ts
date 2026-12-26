"use client";

import { useSyncExternalStore } from "react";

const key = "imajilearn_sidebar";
const narrow = "(max-width: 760px)";
const listeners = new Set<() => void>();
/** On a phone the menu covers the page, so it opens for one page only and is never remembered. */
let openOn: string | undefined;
let chosen: boolean | undefined;

function subscribe(listener: () => void) {
  const query = window.matchMedia(narrow);
  listeners.add(listener);
  query.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    query.removeEventListener("change", listener);
  };
}

function remembered() {
  try {
    return localStorage.getItem(key) === "collapsed";
  } catch {
    return false;
  }
}

export function useSidebar(pathname: string) {
  const collapsed = useSyncExternalStore(
    subscribe,
    () => (window.matchMedia(narrow).matches ? openOn !== pathname : (chosen ?? remembered())),
    () => false,
  );
  function setCollapsed(value: boolean) {
    if (window.matchMedia(narrow).matches) openOn = value ? undefined : pathname;
    else {
      chosen = value;
      try {
        localStorage.setItem(key, value ? "collapsed" : "open");
      } catch {
        // The choice then lasts until the page is reloaded.
      }
    }
    listeners.forEach((listener) => listener());
  }
  return { collapsed, setCollapsed };
}
