import type { Metadata } from "next";
import { Rooms } from "./rooms";
import type { Share } from "./share-form";

export const metadata: Metadata = { title: "Ruang Kelas" };

type Query = { kelas?: string; bagikan?: string; sumber?: string; media?: string; hasil?: string };

/** Exams, worksheets and media link here with what they want to share. */
function shareOf({ bagikan, sumber = "", media, hasil }: Query): Share | undefined {
  const source = (["EXAM", "LKPD", "MATERIAL"] as const).find((name) => name === bagikan);
  const kind = (["reading", "slides", "song", "visual"] as const).find((name) => name === media);
  return source && { source, id: sumber, kinds: kind ? [kind] : [], mediaId: hasil };
}

export default async function RoomsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  return <Rooms startId={query.kelas} share={shareOf(query)} />;
}
