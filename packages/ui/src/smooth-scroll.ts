"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

/** Smooth wheel scrolling for landing pages. People who ask for less motion keep the browser's own scrolling. */
export function SmoothScroll({ offset }: { offset: number }) {
  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | undefined;
    const apply = () => {
      lenis?.destroy();
      lenis = calm.matches ? undefined : new Lenis({ autoRaf: true, anchors: { offset } });
    };
    apply();
    calm.addEventListener("change", apply);
    return () => {
      calm.removeEventListener("change", apply);
      lenis?.destroy();
    };
  }, [offset]);
  return null;
}
