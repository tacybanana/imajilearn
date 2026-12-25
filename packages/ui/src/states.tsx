"use client";

import type { ApiError } from "@imajilearn/api-client";
import type { ReactNode } from "react";
import { useErrorText, useI18n } from "./i18n";
import { Icon } from "./icons";

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="state" role="status">
      <span className="spinner" aria-hidden />
      {label ?? t("loading")}
    </div>
  );
}

export function Failure({ error, retry }: { error: ApiError; retry?: () => void }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const locked = error.status === 403 || error.status === 402;
  return (
    <div className="state" role="alert">
      <Icon name={locked ? "lock" : "alert"} size={28} />
      <p>{errorText(error)}</p>
      {retry && !locked && (
        <button className="btn" type="button" onClick={retry}>
          <Icon name="retry" size={18} /> {t("retry")}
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

export function Notice({ tone = "info", action, children }: { tone?: Tone; action?: ReactNode; children: ReactNode }) {
  return (
    <div className={`notice notice-${tone}`} role={tone === "danger" ? "alert" : "status"}>
      <Icon name={tone === "success" ? "success" : tone === "info" ? "info" : "alert"} />
      <div>{children}</div>
      {action}
    </div>
  );
}

export function ErrorNotice({ error }: { error?: ApiError }) {
  const errorText = useErrorText();
  return error && <Notice tone="danger">{errorText(error)}</Notice>;
}

type Loaded<T> = { data?: T; error?: ApiError; loading: boolean; reload: () => void };

/** Shows exactly one of loading, failed or ready, so a screen cannot mistake a failure for an empty list. */
export function Ready<T>({ state, loading = <Loading />, children }: { state: Loaded<T>; loading?: ReactNode; children: (data: T) => ReactNode }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  if (state.data !== undefined) {
    return (
      <>
        {state.error && (
          <Notice tone="warning">
            {errorText(state.error)} {t("state.stale")}
          </Notice>
        )}
        {children(state.data)}
      </>
    );
  }
  return state.error ? <Failure error={state.error} retry={state.reload} /> : loading;
}
