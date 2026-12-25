import type { ReactNode } from "react";

const INK = "#16181D";

/** physics.ts moves the parts marked data-pupil, data-eye and data-arm. */
function Face({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {[-19, 19].map((eye) => (
        <g key={eye} className={eye > 0 ? "buddy-eye-wink" : undefined} data-eye>
          <ellipse cx={eye} rx="14" ry="16.5" fill="#fff" />
          <g data-pupil>
            <circle cx={eye} r="8.5" fill={INK} />
            <circle cx={eye + 3} cy="-3.5" r="2.8" fill="#fff" />
          </g>
        </g>
      ))}
      <g fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round">
        <path className="buddy-wink" d="M9 3q10-13 20 0" />
        <path className="buddy-mouth-learn" d="M-9 26q9 9 18 0" />
      </g>
      <ellipse className="buddy-mouth-create" cy="29" rx="6" ry="7" fill={INK} />
      <g className="buddy-mouth-play">
        <path d="M-14 23h28q-1 18-14 18t-14-18Z" fill={INK} />
        <path d="M-8 36q8-7 16 0-3 5-8 5t-8-5Z" fill="#FF8A73" />
      </g>
    </g>
  );
}

function Arm({ d, x, y, side }: { d: string; x: number; y: number; side: -1 | 1 }) {
  return <path data-arm={side} data-pivot={`${x} ${y}`} d={d} fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />;
}

function Legs({ x, y, gap }: { x: number; y: number; gap: number }) {
  return (
    <g fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${x - gap / 2} ${y}v22h-11`} />
      <path d={`M${x + gap / 2} ${y}v22h11`} />
    </g>
  );
}

/** Each drawing is a view box and its shapes. */
const art = {
  book: [
    "0 0 220 220",
    <>
      <Arm d="M46 112Q14 116 12 84" x={46} y={112} side={-1} />
      <Arm d="M176 116q32 2 30-34" x={176} y={116} side={1} />
      <Legs x={112} y={184} gap={56} />
      <rect x="42" y="24" width="138" height="166" rx="20" fill="#1D4ED8" />
      <path d="M58 158h122v14a6 6 0 0 1-6 6H62a12 12 0 0 1-4-20Z" fill="#FEF3C7" />
      <path d="M62 24h98a20 20 0 0 1 20 20v116H62Z" fill="#2563EB" />
      <path d="M140 24h22v44l-11-9-11 9Z" fill="#FF5A36" />
      <Face x={118} y={100} size={1.12} />
    </>,
  ],
  pencil: [
    "0 0 170 260",
    <>
      <Arm d="M42 152Q8 150 10 118" x={42} y={152} side={-1} />
      <Arm d="M128 152q34 6 32 38" x={128} y={152} side={1} />
      <Legs x={85} y={222} gap={42} />
      <path d="M40 96 76 20q9-14 18 0l36 76Z" fill="#FEF3C7" />
      <path d="m62 49 14-29q9-14 18 0l14 29q-23 10-46 0Z" fill="#047857" />
      <path d="M40 88q11 14 22 0 12 14 23 0 11 14 23 0 11 14 22 0v106H40Z" fill="#10B981" />
      <path d="M108 88q11 14 22 0v106h-22Z" fill="#059669" />
      <path d="M40 190h90v18H40Z" fill="#E4E4E0" />
      <path d="M40 206h90v10q0 18-18 18H58q-18 0-18-18Z" fill="#FF8A73" />
      <Face x={82} y={132} size={1.06} />
    </>,
  ],
  eraser: [
    "0 0 240 190",
    <>
      <Arm d="M36 92Q8 86 14 54" x={36} y={92} side={-1} />
      <Arm d="M204 92q30-2 26-36" x={204} y={92} side={1} />
      <Legs x={120} y={146} gap={84} />
      <rect x="30" y="22" width="180" height="132" rx="34" fill="#FF5A36" />
      <path d="M142 22h34a34 34 0 0 1 34 34v64a34 34 0 0 1-34 34h-34Z" fill="#FEF3C7" />
      <path d="M142 22h14v132h-14Z" fill="#FACC15" />
      <Face x={87} y={74} size={1.16} />
    </>,
  ],
  star: [
    "0 0 200 200",
    <>
      <path d="m100 24 23 47 52 8-38 36 9 52-46-24-46 24 9-52-38-36 52-8Z" fill="#FACC15" stroke="#FACC15" strokeWidth="24" strokeLinejoin="round" />
      <Face x={100} y={94} size={0.98} />
    </>,
  ],
  bulb: [
    "0 0 180 220",
    <>
      <path d="M90 12a72 72 0 0 0-44 129c10 8 14 16 14 27h60c0-11 4-19 14-27A72 72 0 0 0 90 12Z" fill="#FDE047" />
      <path d="M35 66q8-26 34-34" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
      <path d="M60 164h60v24q0 18-18 18H78q-18 0-18-18Z" fill={INK} />
      <path d="M60 180h60" stroke="#6B7280" strokeWidth="6" />
      <Face x={90} y={84} size={1.08} />
    </>,
  ],
  rocket: [
    "0 0 180 250",
    <>
      <path className="buddy-flame" d="M64 196q26 12 52 0 4 28-26 48-30-20-26-48Z" fill="#FACC15" />
      <path d="M52 118q-38 20-34 70l40-16Zm76 0q38 20 34 70l-40-16Z" fill="#FF5A36" />
      <path d="M90 8q50 40 48 112-1 42-16 72H58q-15-30-16-72Q40 48 90 8Z" fill="#1DA1F2" />
      <path d="M90 8q27 22 39 56-39 16-78 0Q63 30 90 8Z" fill="#FF5A36" />
      <path d="M58 192h64l-6 14H64Z" fill={INK} />
      <Face x={90} y={114} size={1.04} />
    </>,
  ],
  check: [
    "0 0 120 120",
    <>
      <path
        d="m60 14 13 9 16-1 6 15 13 9-4 14 4 15-13 9-6 15-16-1-13 9-13-9-16 1-6-15-13-9 4-15-4-14 13-9 6-15 16 1Z"
        fill="#1DA1F2"
        stroke="#1DA1F2"
        strokeWidth="14"
        strokeLinejoin="round"
      />
      <path d="m39 61 14 14 28-29" fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
    </>,
  ],
  lock: [
    "0 0 110 130",
    <>
      <path d="M30 62V42a25 25 0 0 1 50 0v20" fill="none" stroke="#B9BDC4" strokeWidth="13" strokeLinecap="round" />
      <rect x="12" y="56" width="86" height="66" rx="20" fill="#FACC15" />
      <path d="M55 80v18" stroke={INK} strokeWidth="11" strokeLinecap="round" />
    </>,
  ],
  shield: [
    "0 0 110 130",
    <>
      <path d="M55 8q20 15 44 16v40q0 38-44 58Q11 102 11 64V24Q35 23 55 8Z" fill="#10B981" />
      <path d="M55 8q20 15 44 16v40q0 38-44 58Z" fill="#059669" />
      <path d="m36 64 14 14 25-28" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
    </>,
  ],
  bubble: [
    "0 0 160 130",
    <>
      <path d="M34 10h92a26 26 0 0 1 26 26v38a26 26 0 0 1-26 26H74l-30 24v-24H34A26 26 0 0 1 8 74V36a26 26 0 0 1 26-26Z" fill="#2563EB" />
      <g className="buddy-dots" fill="#fff">
        <circle cx="48" cy="55" r="9" />
        <circle cx="80" cy="55" r="9" />
        <circle cx="112" cy="55" r="9" />
      </g>
    </>,
  ],
  note: [
    "0 0 120 130",
    <>
      <path d="M42 100V30l60-14v70" fill="none" stroke="#FF5A36" strokeWidth="14" strokeLinejoin="round" strokeLinecap="round" />
      <g fill="#FF5A36">
        <ellipse cx="29" cy="103" rx="21" ry="17" />
        <ellipse cx="89" cy="89" rx="21" ry="17" />
      </g>
    </>,
  ],
  leaf: [
    "0 0 130 130",
    <>
      <path d="M14 112C2 48 44 10 118 12c4 72-36 116-92 98Z" fill="#10B981" />
      <path d="M12 122Q34 74 88 40M42 82l-6-26m28 6 26 4" fill="none" stroke="#D1FAE5" strokeWidth="8" strokeLinecap="round" />
    </>,
  ],
  microscope: [
    "0 0 150 180",
    <>
      <path d="M90 52q46 20 34 66-6 22-28 34" fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" />
      <rect x="20" y="148" width="112" height="22" rx="11" fill={INK} />
      <rect x="24" y="116" width="66" height="13" rx="6" fill="#10B981" />
      <g transform="rotate(-24 66 60)">
        <rect x="46" y="22" width="40" height="66" rx="11" fill="#1DA1F2" />
        <rect x="51" y="4" width="30" height="24" rx="8" fill={INK} />
        <rect x="55" y="84" width="22" height="20" rx="5" fill="#FACC15" />
      </g>
    </>,
  ],
} satisfies Record<string, [viewBox: string, shapes: ReactNode]>;

export type BuddyKind = keyof typeof art;

/** Characters with a face hop when clicked. The other drawings are props. */
export const characters: readonly BuddyKind[] = ["book", "pencil", "eraser", "star", "bulb", "rocket"];

export function Buddy({ kind }: { kind: BuddyKind }) {
  const [viewBox, shapes] = art[kind];
  return (
    <svg className="buddy" viewBox={viewBox} aria-hidden focusable="false">
      {shapes}
    </svg>
  );
}
