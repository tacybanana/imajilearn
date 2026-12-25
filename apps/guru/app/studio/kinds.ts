import type { Schemas } from "@imajilearn/api-client";

export type Media = Schemas["Media"];
export type Kind = Media["kind"];

type Studio = { kind: Kind; route: string; segment: string; label: string; name: string };

/** The studios that are open, in the order of the tabs. */
export const studios: Studio[] = [
  { kind: "reading", route: "/bacaan", segment: "reading", label: "studio.illustratedReading", name: "studio.readingName" },
  { kind: "slides", route: "/slide", segment: "slides", label: "studio.slides", name: "studio.slidesName" },
  { kind: "song", route: "/lagu", segment: "song", label: "studio.learningSong", name: "studio.songName" },
  { kind: "visual", route: "/visual", segment: "visual", label: "studio.interactiveVisual", name: "studio.visualName" },
];

export const studioOf = (kind: Kind) => studios.find((studio) => studio.kind === kind)!;

export const isWorking = (media?: Media) => media?.status === "queued" || media?.status === "running";

type Translate = (key: string, values?: Record<string, string | number>) => string;

export function progressText(t: Translate, media: Media) {
  if (media.waiting) return t("studio.waitingForAi");
  const name = t(studioOf(media.kind).name);
  return media.total > 0 ? t("studio.generatingMediaCount", { name, count: media.done, total: media.total }) : t("studio.generatingMedia", { name });
}
