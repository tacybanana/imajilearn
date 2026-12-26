import type { Schemas } from "@imajilearn/api-client";
import { useMemo, useSyncExternalStore } from "react";

type School = Pick<Schemas["School"], "id" | "name" | "district" | "npsn" | "npsnStatus">;

export const lineLimit = 160;
export const faintest = 0.04;
export const strongest = 0.25;

const standard = {
  letterhead: true,
  /** Null lines follow the school profile. */
  lines: [null, null, null, null] as (string | null)[],
  leftLogo: null as string | null,
  rightLogo: null as string | null,
  watermark: null as string | null,
  watermarkOn: true,
  watermarkFromLogo: true,
  opacity: 0.1,
  principal: "",
  principalId: "",
};

export type Branding = typeof standard;

/** How this school prints its papers. It stays in this browser, like a printer setting. */
const keyOf = (school: School) => `imajilearn.print.${school.id}`;

/** Local storage can be edited by hand, so only values of the expected shape are used. */
function read(raw: string | null): Branding {
  let saved: Partial<Record<keyof Branding, unknown>> = {};
  try {
    saved = (JSON.parse(raw ?? "null") as typeof saved | null) ?? {};
  } catch {
    // A damaged entry counts as no entry.
  }
  const image = (value: unknown) => (typeof value === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(value) ? value : null);
  const line = (value: unknown) => (typeof value === "string" ? value.slice(0, lineLimit) : null);
  const flag = (value: unknown) => (typeof value === "boolean" ? value : true);
  const lines: unknown[] = Array.isArray(saved.lines) ? saved.lines : [];
  return {
    letterhead: flag(saved.letterhead),
    lines: standard.lines.map((_, index) => line(lines[index])),
    leftLogo: image(saved.leftLogo),
    rightLogo: image(saved.rightLogo),
    watermark: image(saved.watermark),
    watermarkOn: flag(saved.watermarkOn),
    watermarkFromLogo: flag(saved.watermarkFromLogo),
    opacity: typeof saved.opacity === "number" ? Math.min(strongest, Math.max(faintest, saved.opacity)) : standard.opacity,
    principal: line(saved.principal) ?? "",
    principalId: line(saved.principalId) ?? "",
  };
}

const changed = "imajilearn:print";
// Kept until the page closes when the browser refuses to store it.
const unsaved = new Map<string, string>();

function stored(key: string) {
  try {
    return unsaved.get(key) ?? localStorage.getItem(key);
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(changed, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(changed, listener);
  };
}

export function useBranding(school: School) {
  const key = keyOf(school);
  const raw = useSyncExternalStore(
    subscribe,
    () => stored(key),
    () => null,
  );
  const branding = useMemo(() => read(raw), [raw]);
  /** Null brings back the defaults. False means that the change is lost when the page closes. */
  const save = (next: Partial<Branding> | null) => {
    const value = JSON.stringify(next ? { ...read(stored(key)), ...next } : standard);
    try {
      localStorage.setItem(key, value);
      unsaved.delete(key);
    } catch {
      unsaved.set(key, value);
    }
    window.dispatchEvent(new Event(changed));
    return !unsaved.has(key);
  };
  return { branding, save };
}

/** An unchecked NPSN is left out, so nobody prints a paper that looks like it comes from another school. */
export const letterheadLines = (school: School, { lines }: Branding) =>
  ["", school.district ?? "", school.name, school.npsnStatus === "verified" ? `NPSN ${school.npsn}` : ""].map((usual, index) => lines[index] ?? usual);

/** The picture behind the text, or null while the letterhead or the watermark is off. */
export const watermarkOf = (b: Branding) => (b.letterhead && b.watermarkOn ? (b.watermark ?? (b.watermarkFromLogo ? b.rightLogo : null)) : null);

const longestSide = 800;

/** Three logos of 2 MB do not fit in local storage, so they are made smaller first. */
export async function toDataUrl(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, longestSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/webp", 0.9);
}
