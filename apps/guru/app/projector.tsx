"use client";

import { useI18n } from "@imajilearn/ui";
import { MaximizeIcon } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "./projector.css";

type Props = {
  children: ReactNode;
  toolbar?: ReactNode;
  /** Tells the page when to move its buttons into the projector bar. */
  onActive?: (active: boolean) => void;
};

/** Fills the screen with its content and scales it down until it fits. Works as an overlay where full screen is not allowed. */
export function Projector({ children, toolbar, onActive }: Props) {
  const { t } = useI18n();
  const screen = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState(false);

  const show = useCallback(
    (next: boolean) => {
      setActive(next);
      onActive?.(next);
    },
    [onActive],
  );
  const exit = useCallback(() => {
    show(false);
    button.current?.focus({ preventScroll: true });
    if (document.fullscreenElement === screen.current) document.exitFullscreen().catch(() => {});
  }, [show]);
  const enter = () => {
    show(true);
    screen.current?.requestFullscreen?.().catch(() => {});
  };

  useEffect(() => {
    if (!active) return;
    const onScreen = () => document.fullscreenElement === screen.current;
    let full = onScreen();
    const change = () => {
      if (onScreen()) full = true;
      else if (full) exit();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      exit();
    };
    document.addEventListener("fullscreenchange", change);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      document.removeEventListener("keydown", key);
    };
  }, [active, exit]);

  useLayoutEffect(() => {
    const viewport = frame.current;
    const stage = content.current;
    if (!active || !viewport || !stage) return;
    const fit = () => {
      const scale = Math.min(1, viewport.clientHeight / Math.max(1, stage.offsetHeight), viewport.clientWidth / Math.max(1, stage.scrollWidth));
      stage.style.setProperty("--projector-scale", String(scale));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(viewport);
    observer.observe(stage);
    button.current?.focus({ preventScroll: true });
    return () => {
      observer.disconnect();
      stage.style.removeProperty("--projector-scale");
    };
  }, [active]);

  return (
    <section ref={screen} className={active ? "projector is-active" : "projector"} aria-label={active ? t("projector.mode") : undefined}>
      <div className="projector-bar">
        {toolbar}
        <button ref={button} type="button" className="projector-button" onClick={active ? exit : enter}>
          <MaximizeIcon size={18} aria-hidden />
          {t(active ? "projector.exit" : "projector.mode")}
        </button>
      </div>
      <div className="projector-frame" ref={frame}>
        <div className="projector-content" ref={content}>
          {children}
        </div>
      </div>
    </section>
  );
}
