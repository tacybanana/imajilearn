import type { ReactNode } from "react";

const line = { stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round", fill: "none" } as const;

/** Miniature worksheets for the showcase, drawn on a 260 by 208 canvas. */
export const sheets = {
  crossword: (
    <>
      {[
        [0, 1],
        [1, 1],
        [2, 1],
        [3, 1],
        [1, 0],
        [1, 2],
        [1, 3],
        [3, 2],
        [3, 3],
        [4, 3],
        [5, 3],
      ].map(([x = 0, y = 0]) => (
        <rect key={`${x}${y}`} x={40 + x * 37} y={34 + y * 37} width="33" height="33" rx="6" fill="#fff" stroke="currentColor" strokeWidth="3" />
      ))}
      <g fontSize="20" fontWeight="900" textAnchor="middle" fill="currentColor">
        {["D", "A", "U", "N"].map((letter, index) => (
          <text key={letter} x={56.5 + index * 37} y="94.5">
            {letter}
          </text>
        ))}
      </g>
    </>
  ),
  foldable: (
    <>
      <path d="m42 54 58-20v118l-58 20Z" fill="#fff" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="m100 34 58 20v118l-58-20Z" fill="#FACC15" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="m158 54 58-20v118l-58 20Z" fill="#fff" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="m56 78 30-10M56 98l30-10m86-20 30 10m-30 10 30 10" {...line} />
    </>
  ),
  matching: (
    <>
      {[0, 1, 2].map((row) => (
        <g key={row}>
          <rect x="28" y={34 + row * 50} width="62" height="34" rx="10" fill="#fff" stroke="currentColor" strokeWidth="3" />
          <rect x="170" y={34 + row * 50} width="62" height="34" rx="10" fill={["#FACC15", "#10B981", "#1DA1F2"][row]} stroke="currentColor" strokeWidth="3" />
        </g>
      ))}
      <path d="m94 51 72 50m-72 0 72 50m-72 0L166 51" {...line} />
    </>
  ),
  labeling: (
    <>
      <path d="M130 178v-88" stroke="#047857" strokeWidth="9" strokeLinecap="round" />
      <path d="M130 130q-52 4-60-42 52-4 60 42Zm0-22q4-50 60-54-2 52-60 54Z" fill="#10B981" />
      <path d="M78 96 52 58m122 16 34 34m-74 56h42" {...line} />
      <rect x="20" y="30" width="60" height="26" rx="8" fill="#fff" stroke="currentColor" strokeWidth="3" />
      <rect x="184" y="110" width="60" height="26" rx="8" fill="#fff" stroke="currentColor" strokeWidth="3" />
      <rect x="178" y="151" width="60" height="26" rx="8" fill="#fff" stroke="currentColor" strokeWidth="3" />
    </>
  ),
  observation: (
    <>
      <rect x="34" y="34" width="192" height="138" rx="14" fill="#fff" stroke="currentColor" strokeWidth="3" />
      <path d="M34 70h192M34 104h192M34 138h192M98 34v138M162 34v138" {...line} />
      <circle cx="66" cy="52" r="8" fill="#FACC15" />
      <circle cx="130" cy="52" r="8" fill="#1DA1F2" />
      <circle cx="194" cy="52" r="8" fill="#FF5A36" />
      <path d="M112 88h34m-34 34h22m44-34h30" {...line} />
    </>
  ),
  exam: (
    <>
      <rect x="52" y="22" width="156" height="164" rx="14" fill="#fff" stroke="currentColor" strokeWidth="3" />
      {[0, 1, 2].map((row) => (
        <g key={row}>
          <path d={`M72 ${48 + row * 48}h110`} {...line} />
          {[0, 1, 2, 3].map((option) => (
            <circle key={option} cx={80 + option * 30} cy={68 + row * 48} r="8" fill={option === [1, 3, 0][row] ? "#FF5A36" : "none"} stroke="currentColor" strokeWidth="3" />
          ))}
        </g>
      ))}
    </>
  ),
} satisfies Record<string, ReactNode>;

export type SheetKind = keyof typeof sheets;
export const sheetKinds = Object.keys(sheets) as SheetKind[];
