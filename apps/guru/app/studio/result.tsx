"use client";

import type { Schemas } from "@imajilearn/api-client";
import { ReadingView } from "./reading-view";

/** Shows a finished media in the view of its own kind. */
export function MediaResult({ media }: { media: Schemas["MediaDetail"] }) {
  const pictureOf = (index: number) => (media.pictures[index] ? `/api/v1/media/${media.id}/pictures/${index}` : undefined);
  return media.reading ? <ReadingView reading={media.reading} pictureOf={pictureOf} /> : null;
}
