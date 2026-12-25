"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useI18n } from "./i18n";
import { Icon } from "./icons";

/** Short confirmation that leaves by itself after five seconds. Errors belong next to the form instead. */
export function Toast({ children, art, onDone }: { children: ReactNode; art?: ReactNode; onDone: () => void }) {
  const { t } = useI18n();
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current(), 5000);
    return () => clearTimeout(timer);
  }, [children]);
  return (
    <div className="toast" role="status">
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
