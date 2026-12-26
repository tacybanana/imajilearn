type Inline = { kind: "heading"; level: 2 | 3 | 4; text: string } | { kind: "caption" | "paragraph"; text: string };
export type Block = Inline | { kind: "list"; items: { text: string; value?: number }[] };

const chapter = /^(?:bab|bagian|subbab)\s+(?:\d+|[ivx]+)\b/iu;
const lettered = /^[A-Z][.)]\s+[A-Z][A-Z\s]+$/u;
const marked = /^(#{1,4})\s+(\S.*)$/u;
const bullet = /^(?:([0-9]+)[.)]|[•●▪◦*-])\s+(.+)/u;
const caption = /^(?:gambar|figure|fig\.?|diagram|ilustrasi|tabel)\s+\d/iu;

/** Guesses headings, lists and captions in plain lesson text, so it does not read as one gray block. */
export function sourceBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let open = false;
  for (const raw of text.split(/\r\n?|\n/)) {
    const line = raw.trim();
    const last = blocks.at(-1);
    const heading = marked.exec(line);
    const short = line.length <= 85 && !/[.!?;]$/u.test(line);
    const item = bullet.exec(line);
    if (!line) {
      open = false;
    } else if (heading || (short && (chapter.test(line) || lettered.test(line)))) {
      const level = heading ? Math.max(2, heading[1]!.length) : chapter.test(line) ? 2 : 3;
      blocks.push({ kind: "heading", level: level as 2 | 3 | 4, text: heading?.[2] ?? line });
      open = false;
    } else if (caption.test(line)) {
      blocks.push({ kind: "caption", text: line });
      open = false;
    } else if (item) {
      const entry = { text: item[2]!, ...(item[1] && { value: Number(item[1]) }) };
      const numbered = item[1] !== undefined;
      if (last?.kind === "list" && (last.items[0]?.value !== undefined) === numbered) last.items.push(entry);
      else blocks.push({ kind: "list", items: [entry] });
      open = false;
    } else if (open && last?.kind === "paragraph") {
      last.text += `\n${line}`;
    } else {
      blocks.push({ kind: "paragraph", text: line });
      open = true;
    }
  }
  return blocks;
}
