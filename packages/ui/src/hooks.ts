"use client";

import { ApiError } from "@imajilearn/api-client";
import { useCallback, useEffect, useRef, useState } from "react";

export const asApiError = (error: unknown) => (error instanceof ApiError ? error : new ApiError(0, "UNKNOWN", "Terjadi kendala. Coba lagi."));

type Load<T> = { key: string; data?: T; error?: ApiError };

/**
 * Loads data for a key and reloads when the key changes. Data from an earlier key is never shown for a new one,
 * and a reload keeps the current data on screen. A null key means there is nothing to load yet.
 */
export function useLoad<T>(key: string | null, load: () => Promise<T>) {
  const [state, setState] = useState<Load<T>>();
  const [round, setRound] = useState(0);
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });
  useEffect(() => {
    if (key === null) return;
    let live = true;
    latest.current().then(
      (data) => live && setState({ key, data }),
      (caught: unknown) => {
        if (!live) return;
        const error = asApiError(caught);
        // Someone who lost access must not keep reading what is already on screen.
        const denied = [401, 403, 404].includes(error.status);
        setState((old) => ({ key, data: old?.key === key && !denied ? old.data : undefined, error }));
      },
    );
    return () => {
      live = false;
    };
  }, [key, round]);
  const reload = useCallback(() => setRound((n) => n + 1), []);
  const current = state?.key === key ? state : undefined;
  return { data: current?.data, error: current?.error, loading: key !== null && !current, reload };
}

/** Runs one mutation at a time and keeps its error for the form that started it. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError>();
  const running = useRef(false);
  const run = useCallback(async (action: () => Promise<unknown>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await action();
      return true;
    } catch (caught) {
      setError(asApiError(caught));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return { run, busy, error, clear: useCallback(() => setError(undefined), []) };
}
