import type { Schemas } from "@imajilearn/api-client";

type Note = Schemas["Note"];
export type Category = Note["category"];
export type Dimension = NonNullable<Note["dimension"]>;
export type Level = NonNullable<Note["level"]>;

export const categories: Category[] = ["POSITIF", "PERLU_BIMBINGAN", "P5"];
export const dimensions: Dimension[] = ["BERIMAN", "MANDIRI", "GOTONG_ROYONG", "BERNALAR_KRITIS", "KREATIF", "BERKEBINEKAAN"];
export const levels: Level[] = ["MB", "B", "BSH", "SB"];
