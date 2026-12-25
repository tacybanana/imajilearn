"use client";

import type { ApiError } from "@imajilearn/api-client";
import { Failure } from "@imajilearn/ui";
import { useEffect } from "react";
import { Skeleton } from "../skeleton";

/** A session that ended meanwhile leads back to the names of the class. Everything else is told as it is. */
export function RoomTrouble({ error, again }: { error: ApiError; again: () => void }) {
  const ended = error.status === 401;
  useEffect(() => {
    if (ended) again();
  }, [ended, again]);
  return ended ? <Skeleton /> : <Failure error={error} retry={again} />;
}
