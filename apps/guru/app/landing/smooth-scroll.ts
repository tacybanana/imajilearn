"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

/** Wheel smoothing for the landing page. People who ask for less motion keep native scrolling. */
export function useSmoothScroll() {
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | undefined;
    const apply = () => {
      lenis?.destroy();
      lenis = calm.matches ? undefined : new Lenis({ autoRaf: true, anchors: { offset: -100 } });
    };
    apply();
    calm.addEventListener("change", apply);
    return () => {
      calm.removeEventListener("change", apply);
      lenis?.destroy();
    };
  }, []);
}
