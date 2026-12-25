"use client";

import type { Schemas } from "@imajilearn/api-client";
import { ApiError } from "@imajilearn/api-client";
import { asApiError } from "@imajilearn/ui";
import { useCallback, useEffect, useRef, useState } from "react";

export type DocumentInfo = Schemas["DocumentInfo"];
export type Store<D> = {
  get: (id: string) => Promise<D>;
  save: (document: D) => Promise<D>;
  generate: (document: D) => Promise<D>;
  stop: (id: string) => Promise<D>;
};

export const isGenerating = ({ status }: Pick<DocumentInfo, "status">) => status === "queued" || status === "running";

/** An open document. Every edit is saved a moment later, or on request when manual. Nothing can be edited while AI writes. */
export function useDocument<D extends DocumentInfo>(opened: D, store: Store<D>, { manual = false } = {}) {
  const [document, setDocument] = useState(opened);
  const [saved, setSaved] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError>();
  const draft = useRef<D>(undefined);
  const version = useRef(opened.version);
  const saving = useRef<Promise<boolean>>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { id } = opened;

  const show = useCallback((next: D) => {
    version.current = next.version;
    setDocument(next);
  }, []);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const work = async () => {
      setError(undefined);
      setBusy(true);
      try {
        while (draft.current) {
          const sent: D = draft.current;
          const next = await store.save({ ...sent, version: version.current });
          version.current = next.version;
          // Whoever typed on during the request sends the next round.
          if (draft.current !== sent) continue;
          draft.current = undefined;
          setDocument(next);
          setSaved(true);
        }
        return true;
      } catch (caught) {
        setError(asApiError(caught));
        return false;
      } finally {
        setBusy(false);
      }
    };
    return (saving.current ??= work().finally(() => (saving.current = undefined)));
  }, [store]);

  const edit = (next: D) => {
    draft.current = next;
    setDocument(next);
    setSaved(false);
    clearTimeout(timer.current);
    if (!manual) timer.current = setTimeout(flush, 400);
  };

  const generating = isGenerating(document);
  useEffect(() => {
    if (!generating) return;
    // One missed answer does not matter, the next one comes soon.
    const poll = setInterval(() => store.get(id).then(show, () => {}), 1500);
    return () => clearInterval(poll);
  }, [generating, id, store, show]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (draft.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      if (draft.current && !manual) void flush();
    };
  }, [flush, manual]);

  const act = async (request: () => Promise<D>) => {
    setError(undefined);
    try {
      show(await request());
    } catch (caught) {
      setError(asApiError(caught));
    }
  };
  const discard = () => {
    draft.current = undefined;
    setSaved(true);
  };
  const problem = document.problem && !generating ? new ApiError(0, document.problem.code, document.problem.message) : undefined;
  return {
    document,
    saved,
    saving: busy,
    error,
    /** Why the last generation ended early. */
    problem,
    generating,
    edit,
    flush,
    discard,
    /** Works from what is saved. Edits that nobody saved are lost where saving is manual. */
    generate: async () => {
      if (manual) discard();
      if (await flush()) await act(() => store.generate({ ...document, version: version.current }));
    },
    stop: () => act(() => store.stop(id)),
    /** Drops what could not be saved, for example after an edit on another device. */
    reload: () => {
      discard();
      return act(() => store.get(id));
    },
  };
}
