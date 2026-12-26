"use client";

import type { Schemas } from "@imajilearn/api-client";
import { BookOpenIcon, ClipboardTextIcon, FileTextIcon, FlowArrowIcon, KeyIcon, MusicNotesIcon, PresentationIcon } from "@phosphor-icons/react";
import { useState, type ReactNode } from "react";
import { Notice } from "../states";
import { Pairs, TabSet, TableFrame, type TabItem } from "./parts";

type Copy = Schemas["Copy"];
type Media = Schemas["CopiedMedia"];
type Exam = Schemas["Exam"];
type Worksheet = Schemas["Worksheet"];

/** Where the pictures and songs of a copy are served, and which ones exist. The teacher's own addresses are closed to the school. */
type Files = { path: string; names: string[] };

const songSections = { verse: "Bait", chorus: "Refrain", response: "Tanya jawab" };
const partNames: Record<string, string> = { crust: "Kerak Bumi", mantle: "Mantel", outer_core: "Inti luar", inner_core: "Inti dalam" };
const examTypes = { daily: "Ulangan Harian", midterm: "PTS / UTS", final: "PAS / UAS", remedial: "Remedial" };
const difficulties = { easy: "Mudah", medium: "Sedang", hard: "Sulit", mixed: "Campuran" };
const forms = { multipleChoice: "Pilihan ganda", shortAnswer: "Isian singkat", essay: "Uraian" };
const levels = { C1: "Mengingat", C2: "Memahami", C3: "Menerapkan", C4: "Menganalisis" };
const worksheetTypes = { crossword: "Teka-Teki Silang", foldable: "Lipat-lipatan", matching: "Menjodohkan", labeling: "Melabeli Gambar", observation: "Pengamatan Terstruktur" };
const templates = { "": "", flap3: "3 Flap", flap4: "4 Flap", accordion: "Buku Lipat Zig-Zag", flipBook: "Flip-Book Bertingkat" };
const missing = "Belum diisi";

function Picture({ files, name, alt }: { files: Files; name: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!files.names.includes(name)) return null;
  if (failed) return <Notice tone="warning">Gambar tidak dapat dimuat.</Notice>;
  // eslint-disable-next-line @next/next/no-img-element -- a private file behind the session, which the image optimizer must not keep
  return <img className="review-picture" src={`${files.path}/${name}`} alt={alt} loading="lazy" onError={() => setFailed(true)} />;
}

function Recording({ files, name, label }: { files: Files; name: string; label: string }) {
  const [failed, setFailed] = useState(false);
  if (!files.names.includes(name)) return null;
  if (failed) return <Notice tone="warning">{label} tidak dapat diputar.</Notice>;
  return <audio className="review-audio" controls preload="none" aria-label={label} src={`${files.path}/${name}`} onError={() => setFailed(true)} />;
}

function Lines({ title, items, ordered }: { title: string; items: string[]; ordered?: boolean }) {
  if (items.length === 0) return null;
  const List = ordered ? "ol" : "ul";
  return (
    <section className="stack">
      <h3>{title}</h3>
      <List className="review-lines">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </List>
    </section>
  );
}

function Table({ label, columns, rows }: { label: string; columns: string[]; rows: ReactNode[][] }) {
  return (
    <TableFrame label={label}>
      <thead>
        <tr>
          {columns.map((column, index) => (
            <th key={index} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            {row.map((cell, column) => (
              <td key={column}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </TableFrame>
  );
}

const Prose = ({ children }: { children: ReactNode }) => <p className="review-prose">{children}</p>;

const Options = ({ items }: { items: string[] }) => (
  <ol type="A" className="review-lines">
    {items.map((option, index) => (
      <li key={index}>{option}</li>
    ))}
  </ol>
);

function ReadingView({ reading, prefix, files }: { reading: Schemas["Reading"]; prefix: number; files: Files }) {
  return (
    <>
      <h3>{reading.title}</h3>
      {reading.sections.map((section, index) => (
        <section key={index} className="stack">
          <h3>{section.heading}</h3>
          {section.paragraphs.map((paragraph, i) => (
            <Prose key={i}>{paragraph}</Prose>
          ))}
          <Picture files={files} name={`${prefix}-picture-${index}`} alt={`Ilustrasi ${section.heading}`} />
        </section>
      ))}
      {reading.quiz.length > 0 && (
        <section className="stack">
          <h3>Latihan pemahaman</h3>
          <ol className="review-list">
            {reading.quiz.map((item, index) => (
              <li key={index}>
                <strong>
                  {index + 1}. {item.question}
                </strong>
                <Options items={item.options} />
                <Pairs
                  items={[
                    ["Jawaban", item.options[item.answerIndex]],
                    ["Pembahasan", item.explanation],
                  ]}
                />
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function SlidesView({ slides, prefix, files }: { slides: Schemas["Slides"]; prefix: number; files: Files }) {
  return (
    <>
      <h3>{slides.title}</h3>
      <ol className="review-list">
        {slides.slides.map((slide, index) => (
          <li key={index}>
            <h3>
              {index + 1}. {slide.title}
            </h3>
            <ul className="review-lines">
              {slide.points.map((point, i) => (
                <li key={i}>{point}</li>
              ))}
            </ul>
            <Picture files={files} name={`${prefix}-picture-${index}`} alt={`Ilustrasi ${slide.title}`} />
          </li>
        ))}
      </ol>
    </>
  );
}

function SongView({ song, prefix, files }: { song: Schemas["Song"]; prefix: number; files: Files }) {
  return (
    <>
      <h3>{song.title}</h3>
      {song.versions.map(({ number }) => (
        <Recording key={number} files={files} name={`${prefix}-song-${number}`} label={song.versions.length > 1 ? `Rekaman ${number}` : "Rekaman lagu"} />
      ))}
      <Lines title="Poin belajar" items={song.learningPoints} />
      {song.sections.map((section, index) => (
        <section key={index}>
          <h3>{songSections[section.type]}</h3>
          <Prose>{section.lines.join("\n")}</Prose>
        </section>
      ))}
    </>
  );
}

// ponytail: a visual shows its explanations as text. Move the scenes out of apps/guru if reviewers need to operate them.
function VisualView({ visual }: { visual: Schemas["Visual"] }) {
  const items = [
    ...(visual.detail ? [["Penjelasan", visual.detail] as const] : []),
    ...visual.steps.map((step) => [step.label, step.detail] as const),
    ...visual.parts.map((part) => [part.label ?? partNames[part.id] ?? part.id, part.detail] as const),
  ];
  return (
    <>
      <h3>{visual.title}</h3>
      <ol className="review-list">
        {items
          .filter(([, detail]) => detail)
          .map(([label, detail], index) => (
            <li key={index}>
              <h3>{label}</h3>
              <Prose>{detail}</Prose>
            </li>
          ))}
      </ol>
    </>
  );
}

const mediaTabs = {
  reading: { label: "Bacaan", icon: BookOpenIcon },
  slides: { label: "Slide", icon: PresentationIcon },
  song: { label: "Lagu", icon: MusicNotesIcon },
  visual: { label: "Visual", icon: FlowArrowIcon },
};

function MediaView({ media, prefix, files }: { media: Media; prefix: number; files: Files }) {
  if (media.reading) return <ReadingView reading={media.reading} prefix={prefix} files={files} />;
  if (media.slides) return <SlidesView slides={media.slides} prefix={prefix} files={files} />;
  if (media.song) return <SongView song={media.song} prefix={prefix} files={files} />;
  return media.visual && <VisualView visual={media.visual} />;
}

function MaterialView({ copy, files }: { copy: Copy; files: Files }) {
  const tabs: TabItem<string>[] = [
    ...copy.media.map((media, index) => {
      const same = copy.media.filter((other) => other.kind === media.kind);
      const { label, icon } = mediaTabs[media.kind];
      return { id: String(index), label: same.length > 1 ? `${label} ${same.indexOf(media) + 1}` : label, icon };
    }),
    { id: "text", label: "Teks materi", icon: FileTextIcon },
  ];
  const [tab, setTab] = useState(tabs[0]!.id);
  const media = copy.media[Number(tab)];
  return (
    <TabSet label="Isi materi" tabs={tabs} value={tab} onChange={setTab}>
      {media ? <MediaView media={media} prefix={Number(tab)} files={files} /> : copy.text ? <Prose>{copy.text}</Prose> : <p className="state">Materi ini tidak memuat teks.</p>}
    </TabSet>
  );
}

const examTabs: TabItem<"questions" | "blueprint">[] = [
  { id: "questions", label: "Soal dan kunci", icon: KeyIcon },
  { id: "blueprint", label: "Kisi-kisi", icon: ClipboardTextIcon },
];

function ExamView({ exam }: { exam: Exam }) {
  const [tab, setTab] = useState(examTabs[0]!.id);
  const { header } = exam;
  return (
    <>
      <Pairs
        items={[
          ["Jenis", examTypes[exam.type]],
          ["Sekolah", header.school],
          ["Mata pelajaran", header.subject],
          ["Kelas", header.grade],
          ["Semester", header.semester],
          ["Waktu", header.minutes && `${header.minutes} menit`],
          ["Kesulitan", difficulties[exam.difficulty]],
        ]}
      />
      <TabSet label="Isi naskah ujian" tabs={examTabs} value={tab} onChange={setTab}>
        {tab === "questions" ? (
          <ol className="review-list">
            {exam.questions.map((question, index) => (
              <li key={question.id}>
                <div className="review-head">
                  <h3>
                    Soal {index + 1}
                    <small>{forms[question.form]}</small>
                  </h3>
                  <span className="badge">Skor {question.score}</span>
                </div>
                <Prose>{question.prompt || missing}</Prose>
                {question.options.length > 0 && <Options items={question.options} />}
                <Pairs
                  items={[
                    ["Kunci jawaban", question.answer],
                    ["Pembahasan", question.explanation],
                    ["Pedoman penskoran", question.rubric],
                  ]}
                />
              </li>
            ))}
          </ol>
        ) : (
          <Table
            label="Kisi-kisi soal"
            columns={["No.", "Capaian pembelajaran", "Materi", "Indikator", "Level", "Bentuk", "Skor"]}
            rows={exam.questions.map((question, index) => [
              index + 1,
              question.outcome || missing,
              question.topic || missing,
              question.indicator || missing,
              `${question.level} ${levels[question.level]}`,
              forms[question.form],
              question.score,
            ])}
          />
        )}
      </TabSet>
    </>
  );
}

function CrosswordView({ crossword: { grid, entries } }: { crossword: Schemas["Crossword"] }) {
  const cells = new Map<string, string>();
  for (const word of grid.words) [...word.letters].forEach((letter, i) => cells.set(`${word.row + (word.down ? i : 0)}:${word.col + (word.down ? 0 : i)}`, letter));
  const clues = new Map(entries.map((entry) => [entry.id, entry.clue]));
  return (
    <>
      <div className="review-crossword" role="region" aria-label="Teka-teki silang" tabIndex={0}>
        <div role="img" aria-label="Kisi teka-teki silang berisi jawaban" style={{ gridTemplateColumns: `repeat(${grid.width}, 26px)` }}>
          {Array.from({ length: grid.width * grid.height }, (_, i) => {
            const letter = cells.get(`${Math.floor(i / grid.width)}:${i % grid.width}`);
            return (
              <span key={i} data-filled={letter ? true : undefined}>
                {letter}
              </span>
            );
          })}
        </div>
      </div>
      {(["Mendatar", "Menurun"] as const).map((label) => {
        const words = grid.words.filter((word) => word.down === (label === "Menurun")).toSorted((a, b) => a.number - b.number);
        return (
          words.length > 0 && (
            <section key={label} className="stack">
              <h3>{label}</h3>
              <Table
                label={`Petunjuk ${label.toLowerCase()}`}
                columns={["No.", "Petunjuk", "Jawaban"]}
                rows={words.map((word) => [word.number, clues.get(word.id), word.letters])}
              />
            </section>
          )
        );
      })}
    </>
  );
}

function FoldableView({ foldable }: { foldable: Schemas["Foldable"] }) {
  return (
    <>
      <ol className="review-list">
        {foldable.panels.map((panel, index) => (
          <li key={panel.id}>
            <h3>
              {index + 1}. {panel.frontTitle}
            </h3>
            <Pairs
              items={[
                ["Petunjuk depan", panel.frontPrompt],
                ["Judul dalam", panel.insideTitle],
                ["Isi dalam", panel.insideText],
                ["Kunci jawaban", panel.answer],
              ]}
            />
          </li>
        ))}
      </ol>
      <Lines title="Langkah merakit" items={foldable.steps} ordered />
      <Lines title="Pertanyaan pemandu" items={foldable.questions} />
      <Lines title="Rubrik" items={foldable.rubric} />
    </>
  );
}

function ObservationView({ observation }: { observation: Schemas["Observation"] }) {
  const { columns, examples, rows, questions } = observation;
  return (
    <>
      <Pairs items={[["Tujuan", observation.objective]]} />
      <Lines title="Alat dan bahan" items={observation.supplies} />
      <Lines title="Langkah pengamatan" items={observation.steps} ordered />
      <Table label="Tabel pengamatan" columns={columns} rows={Array.from({ length: rows }, (_, i) => examples[i] ?? columns.map(() => ""))} />
      <ol className="review-list">
        {questions.map((question, index) => (
          <li key={index}>
            <strong>
              {index + 1}. {question.prompt}
            </strong>
            <Pairs items={[["Kunci jawaban", question.answer]]} />
          </li>
        ))}
      </ol>
    </>
  );
}

function WorksheetView({ worksheet, files }: { worksheet: Worksheet; files: Files }) {
  const { crossword, foldable, matching, labeling, observation } = worksheet;
  return (
    <>
      <Pairs
        items={[
          ["Jenis", worksheetTypes[worksheet.type]],
          ["Bentuk", templates[worksheet.template]],
          ["Kesulitan", difficulties[worksheet.difficulty]],
          ["Petunjuk", worksheet.instruction],
        ]}
      />
      <Picture files={files} name="picture" alt={foldable ? "Ilustrasi sampul" : labeling?.title || "Gambar LKPD"} />
      {crossword && <CrosswordView crossword={crossword} />}
      {foldable && <FoldableView foldable={foldable} />}
      {matching && <Table label="Pasangan yang benar" columns={["No.", "Pernyataan", "Pasangan"]} rows={matching.pairs.map((pair, index) => [index + 1, pair.left, pair.right])} />}
      {labeling && (
        <>
          <Pairs
            items={[
              ["Judul gambar", labeling.title],
              ["Keterangan gambar", labeling.caption],
            ]}
          />
          <Table label="Label gambar dan jawabannya" columns={["No.", "Petunjuk", "Jawaban"]} rows={labeling.labels.map((label, index) => [index + 1, label.clue, label.answer])} />
        </>
      )}
      {observation && <ObservationView observation={observation} />}
      <Pairs items={[["Catatan guru", worksheet.notes]]} />
    </>
  );
}

/** Shows a frozen copy, read only. */
export function CopyViewer({ copy, files }: { copy: Copy; files: Files }) {
  return (
    <div className="stack">
      {copy.exam ? <ExamView exam={copy.exam} /> : copy.worksheet ? <WorksheetView worksheet={copy.worksheet} files={files} /> : <MaterialView copy={copy} files={files} />}
    </div>
  );
}
