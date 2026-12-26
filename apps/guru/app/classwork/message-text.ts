import type { Schemas } from "@imajilearn/api-client";
import { dimensions } from "./notes.ts";

type Note = Schemas["Note"];
export type Subject = {
  name: string;
  score: number | null;
  /** Some assessment that counts has no score yet. */
  provisional: boolean;
  status: Schemas["StudentGrade"]["status"];
  kktp: number;
  below: { title: string; score: number }[];
};
export type Facts = { subjects: Subject[]; attendance?: Schemas["AttendanceRow"]; notes: Note[]; absenceLimit: number };
export type People = { student: string; classroom: string; semester: number; teacher: string; school: string };

export const messageKinds = ["RINGKASAN_SEMESTER", "REMEDIAL", "PERLU_PERHATIAN", "APRESIASI"] as const;
export type MessageKind = (typeof messageKinds)[number];

/** Keeps a wa.me link below the length browsers accept. */
export const messageLimit = 1500;

const topic: Record<MessageKind, string> = {
  RINGKASAN_SEMESTER: "ringkasan semester",
  REMEDIAL: "pendampingan remedial",
  PERLU_PERHATIAN: "perlu perhatian",
  APRESIASI: "apresiasi",
};

export const nothingToSay: Record<MessageKind, string> = {
  RINGKASAN_SEMESTER: "Belum ada data kehadiran, nilai, atau catatan yang dapat dibagikan untuk siswa ini.",
  REMEDIAL: "Tidak ada mapel atau penilaian yang perlu remedial untuk siswa ini.",
  PERLU_PERHATIAN: "Belum ada catatan yang dapat dibagikan atau ketidakhadiran yang perlu perhatian untuk siswa ini.",
  APRESIASI: "Belum ada capaian tuntas/pengayaan atau catatan positif yang dapat dibagikan untuk siswa ini.",
};

const dimensionName = {
  BERIMAN: "Beriman, bertakwa kepada Tuhan YME, dan berakhlak mulia",
  MANDIRI: "Mandiri",
  GOTONG_ROYONG: "Bergotong royong",
  BERNALAR_KRITIS: "Bernalar kritis",
  KREATIF: "Kreatif",
  BERKEBINEKAAN: "Berkebinekaan global",
};
const levelName = { MB: "Mulai Berkembang", B: "Berkembang", BSH: "Berkembang Sesuai Harapan", SB: "Sangat Berkembang" };

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const provisional = (subject: Subject) => (subject.provisional ? " (sementara)" : "");
const scoreLine = (subject: Subject) => `- ${oneLine(subject.name)}: ${subject.score === null ? "belum ada nilai" : `${subject.score}${provisional(subject)}`}`;

/** A heading with its lines, or nothing when there are no lines. */
const block = (heading: string, lines: string[]) => (lines.length ? [[heading, ...lines]] : []);

function attendanceLines({ attendance }: Facts) {
  if (!attendance?.days) return [];
  const rate = attendance.presentRate === null ? "" : ` (${attendance.presentRate}%)`;
  return [`Hadir ${attendance.H} dari ${attendance.days} hari tercatat${rate}; sakit ${attendance.S}, izin ${attendance.I}, tanpa keterangan ${attendance.A}.`];
}

/** Notes arrive newest first, so the first one per dimension is the current level. */
const p5Lines = (notes: Note[]) =>
  dimensions.flatMap((dimension) => {
    const level = notes.find((note) => note.dimension === dimension)?.level;
    return level ? [`- ${dimensionName[dimension]}: ${levelName[level]}`] : [];
  });

const latest = (notes: Note[], category: Note["category"]) =>
  notes
    .filter((note) => note.category === category)
    .slice(0, 3)
    .map((note) => `- ${oneLine(note.text)}`);

function remedialLines(subject: Subject) {
  const final = subject.status === "PERLU_REMEDIAL" && subject.score !== null ? ` (nilai akhir ${subject.score}${provisional(subject)}, KKTP ${subject.kktp})` : "";
  return [`- ${oneLine(subject.name)}${final}`, ...subject.below.map((item) => `  - ${oneLine(item.title)}: ${item.score}`)];
}

/** The paragraphs of one kind of message. No paragraphs means there is nothing worth writing about. */
const bodies: Record<MessageKind, (facts: Facts) => string[][]> = {
  RINGKASAN_SEMESTER: (facts) => [
    ...block("Kehadiran:", attendanceLines(facts)),
    ...block("Nilai per mata pelajaran:", facts.subjects.map(scoreLine)),
    ...block("Perkembangan kokurikuler (P5):", p5Lines(facts.notes)),
    ...block("Catatan perkembangan:", latest(facts.notes, "POSITIF")),
  ],
  REMEDIAL: ({ subjects }) => {
    const weak = subjects.filter((subject) => subject.status === "PERLU_REMEDIAL" || subject.below.length > 0);
    if (weak.length === 0) return [];
    return [
      ["Ada beberapa materi yang masih perlu diperkuat:", ...weak.flatMap(remedialLines)],
      [
        "Saya akan memberikan kesempatan remedial di sekolah. Kami mohon dukungan Bapak/Ibu untuk menemani Ananda mengulang materi ini di rumah, cukup 15–20 menit setiap hari dengan suasana yang menyenangkan. Setiap usaha Ananda sangat berarti.",
      ],
    ];
  },
  PERLU_PERHATIAN: (facts) => {
    const often = (facts.attendance?.A ?? 0) >= facts.absenceLimit;
    const body = [
      ...(often
        ? [["Kehadiran:", ...attendanceLines(facts), "Kami ingin memahami kondisi Ananda agar dapat membantu bersama. Mohon kabari saya bila ada hal yang perlu kami ketahui."]]
        : []),
      ...block("Catatan dari sekolah:", latest(facts.notes, "PERLU_BIMBINGAN")),
    ];
    return body.length ? [...body, ["Mari kita dampingi Ananda bersama-sama. Saya terbuka untuk berdiskusi kapan pun Bapak/Ibu berkenan."]] : [];
  },
  APRESIASI: ({ subjects, notes }) => {
    const passed = subjects.filter((subject) => subject.status === "PENGAYAAN" || subject.status === "TUNTAS");
    const body = [
      ...block(
        "Capaian belajar:",
        passed.map((subject) => `${scoreLine(subject)}${subject.status === "PENGAYAAN" ? " — sangat baik" : " — tuntas"}`),
      ),
      ...block("Perkembangan kokurikuler (P5):", p5Lines(notes)),
      ...block("Hal baik yang kami amati:", latest(notes, "POSITIF")),
    ];
    return body.length ? [...body, ["Terima kasih atas dukungan Bapak/Ibu di rumah. Semoga Ananda terus semangat belajar."]] : [];
  },
};

const join = (paragraphs: string[][]) => paragraphs.map((lines) => lines.join("\n")).join("\n\n");

/** Writes the message in Indonesian for a guardian. Only notes marked shareable are used, whatever the caller passes. */
export function writeMessage(kind: MessageKind, people: People, facts: Facts) {
  const body = bodies[kind]({ ...facts, notes: facts.notes.filter((note) => note.shareable) });
  if (body.length === 0) return undefined;
  const opening = [
    `Yth. Bapak/Ibu wali murid Ananda ${oneLine(people.student)} (kelas ${oneLine(people.classroom)}),`,
    `Bersama pesan ini saya sampaikan ${topic[kind]} Ananda untuk semester ${people.semester}.`,
  ];
  const closing = ["Terima kasih atas perhatian dan kerja sama Bapak/Ibu.", "Hormat kami,", oneLine(people.teacher), oneLine(people.school)].filter(Boolean);

  let text = join([opening, ...body, closing]);
  const shortened = text.length > messageLimit;
  // Whole lines go from the end of the body, and the reader is told there was more.
  while (text.length > messageLimit && body.length) {
    const last = body.at(-1)!;
    last.pop();
    if (last.length === 0) body.pop();
    text = join([opening, ...body, ["(Rincian lainnya dapat Bapak/Ibu tanyakan langsung kepada saya.)"], closing]);
  }
  return { text, shortened };
}

/** What one gradebook says about one student. */
export function subjectOf(book: Schemas["Gradebook"], studentId: string): Subject | undefined {
  const grade = book.grades.find((item) => item.studentId === studentId);
  if (!grade) return undefined;
  const { kktp } = book.settings;
  return {
    name: book.subject.name,
    score: grade.rounded,
    provisional: grade.rounded !== null && grade.missingKinds.length > 0,
    status: grade.status,
    kktp,
    below: book.assessments.flatMap(({ id, kind, title }) => {
      const score = grade.cells[id]?.rounded ?? null;
      return kind !== "FORMATIF" && kind !== "TUGAS_LKPD" && score !== null && score < kktp ? [{ title, score }] : [];
    }),
  };
}
