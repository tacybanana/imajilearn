import type { Pin } from "./kit";
import type { Spot } from "./viewer";

export type Label = { left: number; top: number; path: string };

type Item = { spot: Spot; pin: Pick<Pin, "side" | "lift">; width: number };

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/** Puts the labels in two columns beside the model, close to their part and without covering each other. */
export function placeLabels(items: Item[], width: number, height: number): (Label | undefined)[] {
  const phone = width < 540;
  const margin = phone ? 9 : 24;
  const gap = phone ? 44 : 47;
  const runway = phone ? 23 : 40;
  const [first, last] = [24, height - 82];
  // Wide screens keep the columns near the model.
  const rail = phone ? margin : Math.max(margin, width / 2 - 290);
  const labels: (Label | undefined)[] = items.map(() => undefined);
  for (const side of ["left", "right"] as const) {
    const column = items
      .map((item, index) => ({ ...item, index, row: item.spot.y + (item.pin.lift ?? 0) }))
      .filter(({ pin, spot }) => pin.side === side && !spot.hidden)
      .sort((a, b) => a.row - b.row);
    let previous = first - gap;
    column.forEach(({ index, spot, row, width: own }, place) => {
      const top = clamp(row, previous + gap, last - gap * (column.length - place - 1));
      previous = top;
      const left = side === "left" ? clamp(spot.x - own - runway, rail, width - own - margin) : clamp(spot.x + runway, margin, width - own - rail);
      const [near, far] = side === "left" ? [left + own - 4, left + 4] : [left + 4, left + own - 4];
      labels[index] = { left, top, path: `M ${spot.x} ${spot.y} L ${near} ${top + 11} H ${far}` };
    });
  }
  return labels;
}
