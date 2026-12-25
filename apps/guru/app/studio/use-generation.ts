"use client";

import { api, ApiError, call } from "@imajilearn/api-client";
import { useAction } from "@imajilearn/ui";
import { useEffect, useRef, useState } from "react";
import { isWorking, type Kind, type Media } from "./kinds";
import { loadMedia } from "./load";
import { useFollow } from "./media-jobs";

export const saveDraft = (kind: Kind, materialId: string, pages: number[]) => call(api.POST("/api/v1/media", { body: { kind, materialId, pages } }));

/** Starts a generation and follows it. When the screen that started it goes away, the corner of the app takes over. */
export function useGeneration(onReady: (media: Media) => void) {
  const follow = useFollow();
  const { run, busy, error } = useAction();
  const [media, setMedia] = useState<Media>();
  const working = isWorking(media) ? media?.id : undefined;

  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => {
      // One missed answer does not matter, the next one comes soon.
      loadMedia(working).then(setMedia, () => {});
    }, 1500);
    return () => clearInterval(timer);
  }, [working]);

  const latest = useRef({ media, follow, onReady });
  useEffect(() => {
    latest.current = { media, follow, onReady };
  });
  useEffect(
    () => () => {
      const { media, follow } = latest.current;
      if (media && isWorking(media)) follow(media);
    },
    [],
  );
  const ready = media?.status === "ready";
  useEffect(() => {
    if (ready && latest.current.media) latest.current.onReady(latest.current.media);
  }, [ready]);

  const start = (kind: Kind, materialId: string, pages: number[]) =>
    run(async () => {
      const draft = await saveDraft(kind, materialId, pages);
      setMedia(await call(api.POST("/api/v1/media/{id}/generation", { params: { path: { id: draft.id } } })));
    });
  const problem = media?.status === "failed" ? new ApiError(0, media.problem.code, media.problem.message) : undefined;
  return { start, media, working: busy || Boolean(working), error: error ?? problem };
}
