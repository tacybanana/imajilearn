export const studentLimit = 60;

type Reason = "studentNameRequired" | "studentNameInvalid" | "rollRange" | "rollTaken" | "rollDuplicate" | "nisnInvalid" | "studentLimit";
export type RosterRow = {
  line: number;
  rollNumber: number | null;
  name: string;
  nisn: string | null;
  problem?: { reason: Reason; number?: number };
};
export type NewStudent = { rollNumber: number; name: string; nisn: string | null };

const headings = /^(no\.?|nomor|absen|(no\.?\s*)absen|nama(\s+siswa)?|nisn)$/i;

/** Splits one line of CSV. A quoted cell may hold the separator, and "" inside it is a quote. */
function cellsOf(line: string, separator: string) {
  if (separator === "\t") return line.split("\t").map((cell) => cell.trim());
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i]!;
    if (char === '"' && quoted && line[i + 1] === '"') cell += line[++i];
    else if (char === '"') quoted = !quoted;
    else if (char === separator && !quoted) {
      cells.push(cell);
      cell = "";
    } else cell += char;
  }
  return [...cells, cell].map((text) => text.trim());
}

/** Tells a roll number, a name and an NISN apart. A line without a roll number gets the next free one. */
function read(cells: string[]) {
  if (cells.length === 1) return { name: cells[0]!, nisn: "" };
  if (cells.length === 2 && !/^\d{1,3}$/.test(cells[0]!) && /^\d{10}$/.test(cells[1]!)) return { name: cells[0]!, nisn: cells[1]! };
  return { roll: cells[0]!, name: cells[1]!, nisn: cells[2] ?? "" };
}

/** Reads rows pasted from a spreadsheet, a CSV file, or a plain list of names. */
export function parseRoster(text: string, taken: number[]) {
  const lines = text
    .split(/\r\n?|\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const first = lines[0] ?? "";
  const separator = first.includes("\t") ? "\t" : first.includes(";") ? ";" : ",";
  const start = first && cellsOf(first, separator).every((cell) => headings.test(cell)) ? 1 : 0;

  const existing = new Set(taken);
  const used = new Set<number>();
  const nextFree = () => {
    for (let number = 1; number <= studentLimit; number++) if (!existing.has(number) && !used.has(number)) return number;
    return null;
  };

  const rows: RosterRow[] = [];
  const ready: NewStudent[] = [];
  lines.slice(start).forEach((line, index) => {
    const cells = read(cellsOf(line, separator));
    const name = cells.name.replace(/\s+/g, " ");
    const nisn = cells.nisn || null;
    const number = cells.roll === undefined ? nextFree() : /^\d+$/.test(cells.roll) ? Number(cells.roll) : null;
    const inRange = number !== null && number >= 1 && number <= studentLimit;

    let problem: RosterRow["problem"];
    if (!name) problem = { reason: "studentNameRequired" };
    else if (name.length > 80 || /\p{Cc}/u.test(name)) problem = { reason: "studentNameInvalid" };
    else if (!inRange) problem = { reason: cells.roll === undefined ? "studentLimit" : "rollRange" };
    else if (existing.has(number)) problem = { reason: "rollTaken", number };
    else if (used.has(number)) problem = { reason: "rollDuplicate", number };
    else if (nisn && !/^\d{10}$/.test(nisn)) problem = { reason: "nisnInvalid" };
    else if (existing.size + ready.length >= studentLimit) problem = { reason: "studentLimit" };
    else ready.push({ rollNumber: number, name, nisn });

    if (inRange) used.add(number);
    rows.push({ line: start + index + 1, rollNumber: number, name, nisn, problem });
  });
  return { rows, ready };
}

export const nextRoll = (taken: number[]) => {
  for (let number = 1; number <= studentLimit; number++) if (!taken.includes(number)) return number;
  return studentLimit;
};
