"use client";

import type { ApiError } from "@imajilearn/api-client";
import { ArrowClockwiseIcon, CheckCircleIcon, InfoIcon, LockKeyIcon, WarningCircleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

export function Loading({ label = "Memuat" }: { label?: string }) {
  return (
    <div className="state" role="status">
      <span className="spinner" aria-hidden />
      {label}
    </div>
  );
}

export function Failure({ error, retry }: { error: ApiError; retry?: () => void }) {
  const locked = error.status === 403 || error.status === 402;
  const Icon = locked ? LockKeyIcon : WarningCircleIcon;
  return (
    <div className="state" role="alert">
      <Icon size={28} aria-hidden />
      <p>{error.message}</p>
      {retry && !locked && (
        <button className="btn" type="button" onClick={retry}>
          <ArrowClockwiseIcon size={18} aria-hidden /> Coba lagi
        </button>
      )}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="state">
      {icon}
      <p>{title}</p>
      {children}
    </div>
  );
}

type Tone = "info" | "success" | "warning" | "danger";

export function Notice({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  const Icon = tone === "success" ? CheckCircleIcon : tone === "info" ? InfoIcon : WarningCircleIcon;
  return (
    <div className={`notice notice-${tone}`} role={tone === "danger" ? "alert" : "status"}>
      <Icon size={20} aria-hidden />
      <div>{children}</div>
    </div>
  );
}

type Loaded<T> = { data?: T; error?: ApiError; loading: boolean; reload: () => void };

/** Shows exactly one of loading, failed or ready, so a screen cannot mistake a failure for an empty list. */
export function Ready<T>({ state, children }: { state: Loaded<T>; children: (data: T) => ReactNode }) {
  if (state.data !== undefined) {
    return (
      <>
        {state.error && <Notice tone="warning">{state.error.message} Data terakhir masih ditampilkan.</Notice>}
        {children(state.data)}
      </>
    );
  }
  return state.error ? <Failure error={state.error} retry={state.reload} /> : <Loading />;
}
