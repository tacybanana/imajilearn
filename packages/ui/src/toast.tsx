"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "./i18n";
import { Icon } from "./icons";

type ToastProps = { children: ReactNode; tone?: "success" | "delete" | "error"; art?: ReactNode; onDone: () => void };

/** Short confirmation that leaves by itself, unless someone is reading it. A popover, so an open dialog does not cover it. */
export function Toast({ children, tone = "success", art, onDone }: ToastProps) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    ref.current?.showPopover();
  }, []);
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => done.current(), tone === "error" ? 8000 : 5000);
    return () => clearTimeout(timer);
  }, [held, tone]);
  const hold = () => setHeld(true);
  const release = () => setHeld(false);
  return (
    <div
      ref={ref}
      popover="manual"
      className={`toast toast-${tone}`}
      role={tone === "error" ? "alert" : "status"}
      onMouseEnter={hold}
      onMouseLeave={release}
      onFocus={hold}
      onBlur={release}
    >
      <span className="toast-art" aria-hidden>
        {art ?? <Icon name="success" />}
      </span>
      <p>{children}</p>
      <button type="button" className="icon-btn" aria-label={t("closeNotice")} onClick={onDone}>
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}
