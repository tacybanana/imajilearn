"use client";

import type { Schemas } from "@imajilearn/api-client";
import { ReadingView } from "./reading-view";
import { SlidesView } from "./slides-view";
import { SongView } from "./song-view";
import { VisualView } from "./visual-view";

type Detail = Schemas["MediaDetail"];

/** The address of one picture. The time of the last change is part of it, so the browser never shows a replaced picture. */
export const pictureOf = (media: Detail, index: number) => (media.pictures[index] ? `/api/v1/media/${media.id}/pictures/${index}?v=${Date.parse(media.updatedAt)}` : undefined);

/** Shows a finished media in the view of its own kind. */
export function MediaResult({ media }: { media: Detail }) {
  if (media.reading) return <ReadingView reading={media.reading} pictureOf={(index) => pictureOf(media, index)} />;
  if (media.slides) return <SlidesView deck={media.slides} pictureOf={(index) => pictureOf(media, index)} media={media} />;
  if (media.song) return <SongView song={media.song} audioOf={(version) => `/api/v1/media/${media.id}/songs/${version}`} />;
  if (media.visual) return <VisualView visual={media.visual} />;
  return null;
}
