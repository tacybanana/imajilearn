"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Shows frames one after the other, slower each time, and then finishes. Skipped for people who prefer less motion. */
export function useFrames<T>() {
  const [frame, setFrame] = useState<T>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const play = useCallback((frames: T[], finish: () => void) => {
    if (timer.current !== undefined) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
    const show = (index: number) => {
      setFrame(() => frames[index]);
      if (index === frames.length) {
        timer.current = undefined;
        return finish();
      }
      timer.current = setTimeout(show, 75 + index * index * 3, index + 1);
    };
    show(0);
  }, []);
  return { frame, play };
}
