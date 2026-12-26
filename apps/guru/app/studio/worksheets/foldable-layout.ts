import { panelCounts, type Template } from "./worksheet.ts";

/** All sizes are millimetres from the corner of the printable area of a portrait A4 sheet. */
export const page = { width: 210, height: 297, margin: 12, safeWidth: 186, safeHeight: 273 };
const headerHeight = 30;
const coverWidth = 40;
const glueHeight = 12;
const bodyTop = headerHeight + 4;
const bodyHeight = page.safeHeight - bodyTop;

type Rect = { x: number; y: number; width: number; height: number };
export type Role = "front" | "inside" | "panel";
export type Box = Rect & { role: Role; panel: number };
export type Line = { x1: number; y1: number; x2: number; y2: number };
export type Layout = {
  header: Rect;
  cover?: Rect;
  boxes: Box[];
  glue: Rect[];
  cuts: Line[];
  /** Where a piece starts, marked with scissors. */
  scissors: { x: number; y: number }[];
  folds: (Line & { label: string })[];
};

const halves = (value: number) => Math.floor(value * 2) / 2;

/** Places the pieces of a foldable. Everything is on one side of the paper, because school printers rarely align both. */
export function layFoldable(template: Template, panels: number, withCover: boolean): Layout {
  const width = page.safeWidth;
  const layout: Layout = {
    header: { x: 0, y: 0, width: withCover ? width - coverWidth - 4 : width, height: headerHeight },
    ...(withCover && { cover: { x: width - coverWidth, y: 0, width: coverWidth, height: headerHeight } }),
    boxes: [],
    glue: [],
    cuts: [],
    scissors: [],
    folds: [],
  };
  const box = (role: Role, panel: number, x: number, y: number, width: number, height: number) => layout.boxes.push({ role, panel, x, y, width, height });
  const fold = (y: number, label = "LIPAT") => layout.folds.push({ x1: 0, y1: y, x2: width, y2: y, label });
  const piece = (y: number, height: number) => {
    const corners = [
      [0, y],
      [width, y],
      [width, y + height],
      [0, y + height],
    ] as const;
    corners.forEach(([x1, y1], i) => {
      const [x2, y2] = corners[(i + 1) % 4]!;
      layout.cuts.push({ x1, y1, x2, y2 });
    });
    layout.scissors.push({ x: 6, y });
  };

  if (template === "accordion") {
    const height = halves((bodyHeight - glueHeight) / panels);
    const end = bodyTop + panels * height;
    for (let i = 0; i < panels; i++) {
      box("panel", i, 0, bodyTop + i * height, width, height);
      if (i) fold(bodyTop + i * height, i % 2 ? "LIPAT KE BELAKANG" : "LIPAT KE DEPAN");
    }
    layout.glue.push({ x: 0, y: end, width, height: glueHeight });
    fold(end);
    piece(bodyTop, end - bodyTop + glueHeight);
    return layout;
  }

  if (template === "flipBook") {
    // Sheets of growing length. Lifting one shows its text on the next sheet, right above the title of that sheet.
    const strip = 8;
    const gap = 3;
    const tab = halves((bodyHeight - (panels + 1) * strip - panels * gap) / ((panels * (panels + 1)) / 2 + panels));
    let y = bodyTop;
    for (let sheet = 0; sheet <= panels; sheet++) {
      const inside = sheet * tab;
      const last = sheet === panels;
      layout.glue.push({ x: 0, y, width, height: strip });
      if (sheet) box("inside", sheet - 1, 0, y + strip, width, inside);
      if (!last) box("front", sheet, 0, y + strip + inside, width, tab);
      const height = strip + inside + (last ? 0 : tab);
      piece(y, height);
      y += height + gap;
    }
    return layout;
  }

  // A strip with flaps, and below it the texts that go under them.
  const flap = width / panels;
  const height = halves((bodyHeight - glueHeight - 8) / 2);
  const flaps = bodyTop + glueHeight;
  const texts = flaps + height + 8;
  layout.glue.push({ x: 0, y: bodyTop, width, height: glueHeight });
  piece(bodyTop, glueHeight + height);
  fold(flaps);
  piece(texts, height);
  for (let i = 0; i < panels; i++) {
    box("front", i, i * flap, flaps, flap, height);
    box("inside", i, i * flap, texts, flap, height);
    if (i) layout.cuts.push({ x1: i * flap, y1: flaps + height, x2: i * flap, y2: flaps });
  }
  return layout;
}

export const fitsTemplate = (template: Template, panels: number) => panels >= panelCounts[template].min && panels <= panelCounts[template].max;
