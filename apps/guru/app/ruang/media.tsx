"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import {
  BookOpenTextIcon,
  BoxIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  FileTextIcon,
  Music2Icon,
  PresentationIcon,
  RotateCcwIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { karaokeAt } from "../studio/karaoke";
import { useNarration } from "../studio/narration";
import { VisualView } from "../studio/visual-view";

type Media = Schemas["StudentMedia"];

const kinds = {
  reading: { label: "room.reading", Icon: BookOpenTextIcon },
  slides: { label: "room.slides", Icon: PresentationIcon },
  song: { label: "room.song", Icon: Music2Icon },
  visual: { label: "room.visual", Icon: BoxIcon },
};

export function MediaViewer({ taskId, media }: { taskId: string; media: Media[] }) {
  const { t } = useI18n();
  const id = useId();
  const [index, setIndex] = useState(0);
  const open = media[index];
  if (!open) {
    return (
      <div className="room-alert" role="status">
        {t("room.sourceDeleted")}
      </div>
    );
  }
  const base = `/api/v1/student/assignments/${taskId}/media/${open.id}`;
  const body = <MediaBody key={open.id} media={open} base={base} />;
  if (media.length === 1) {
    const { label, Icon } = kinds[open.kind];
    return (
      <div className="room-media">
        <div className="room-pills">
          <span className="room-pill is-info">
            <Icon size={13} aria-hidden />
            {t(label)}
          </span>
        </div>
        {body}
      </div>
    );
  }
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = media.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setIndex(next);
    event.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[next]?.focus();
  };
  return (
    <div className="room-media">
      <div className="room-media-tabs" role="tablist" aria-label={t("room.chooseFormat")} onKeyDown={move}>
        {media.map(({ kind }, at) => {
          const { label, Icon } = kinds[kind];
          return (
            <button
              key={kind}
              type="button"
              role="tab"
              id={`${id}-tab-${at}`}
              aria-selected={at === index}
              aria-controls={`${id}-panel`}
              tabIndex={at === index ? 0 : -1}
              onClick={() => setIndex(at)}
            >
              <Icon size={17} aria-hidden />
              {t(label)}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${index}`}>
        {body}
      </div>
    </div>
  );
}

function MediaBody({ media, base }: { media: Media; base: string }) {
  const { reading, slides, song, visual, pictures } = media;
  const pictureOf = (index: number) => (pictures[index] ? `${base}/pictures/${index}` : undefined);
  if (reading) return <ReadingPages reading={reading} pictureOf={pictureOf} />;
  if (slides) return <SlidePages slides={slides} pictureOf={pictureOf} />;
  if (song) return <SongPlayer song={song} audioOf={(version) => `${base}/songs/${version}`} />;
  return (
    visual && (
      <div className="room-visual">
        <VisualView visual={visual} />
      </div>
    )
  );
}

type PagesProps = { label: string; count: number; children: (index: number) => ReactNode };

function Pages({ label, count, children }: PagesProps) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  return (
    <>
      {children(index)}
      <nav className="room-pages" aria-label={label}>
        <button type="button" className="room-btn is-compact" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          <ChevronLeftIcon size={18} aria-hidden />
          {t("room.previous")}
        </button>
        <span aria-live="polite">
          {index + 1} / {count}
        </span>
        <button type="button" className="room-btn is-compact" disabled={index === count - 1} onClick={() => setIndex(index + 1)}>
          {t("room.next")}
          <ChevronRightIcon size={18} aria-hidden />
        </button>
      </nav>
    </>
  );
}

type Pictures = { pictureOf: (index: number) => string | undefined };

function Illustration({ source, title }: { source?: string; title: string }) {
  const { t } = useI18n();
  return (
    source && (
      <div className="room-picture">
        {/* eslint-disable-next-line @next/next/no-img-element -- a private picture from the API, already in its final size */}
        <img src={source} alt={t("room.illustrationFor", { title })} width={1024} height={1024} />
      </div>
    )
  );
}

function ReadingPages({ reading, pictureOf }: { reading: Schemas["Reading"] } & Pictures) {
  const { t } = useI18n();
  return (
    <div className="room-panel">
      <Pages label={t("room.readingNavigation")} count={reading.sections.length}>
        {(index) => <ReadingSection key={index} reading={reading} index={index} picture={pictureOf(index)} />}
      </Pages>
    </div>
  );
}

function ReadingSection({ reading, index, picture }: { reading: Schemas["Reading"]; index: number; picture?: string }) {
  const { t } = useI18n();
  const { heading, paragraphs } = reading.sections[index]!;
  const { speaking, toggle, problem } = useNarration(heading, paragraphs);
  const questions = reading.quiz.filter((item) => item.sectionIndex === index);
  const SoundIcon = speaking ? VolumeXIcon : Volume2Icon;
  return (
    <>
      <div className="room-panel-head">
        <div>
          <div className="room-kicker">{reading.title}</div>
          <h3>{heading}</h3>
        </div>
        <button type="button" className="room-btn is-compact" aria-pressed={speaking} onClick={toggle}>
          <SoundIcon size={17} aria-hidden />
          {t(speaking ? "room.stopReading" : "room.readAloud")}
        </button>
      </div>
      {problem && (
        <p className="room-alert" role="alert">
          {t(problem)}
        </p>
      )}
      <div className={picture ? "room-spread has-picture" : "room-spread"}>
        <div className="room-paragraphs">
          {paragraphs.map((paragraph, at) => (
            <p key={at}>{paragraph}</p>
          ))}
        </div>
        <Illustration source={picture} title={heading} />
      </div>
      {questions.length > 0 && (
        <div className="room-quiz" aria-label={t("room.comprehensionPractice")}>
          {questions.map((question, at) => (
            <Practice key={at} question={question} number={questions.length > 1 ? at + 1 : index + 1} />
          ))}
        </div>
      )}
    </>
  );
}

/** A question to check oneself. Nothing of it is sent or graded. */
function Practice({ question, number }: { question: Schemas["Question"]; number: number }) {
  const { t } = useI18n();
  const id = useId();
  const [chosen, setChosen] = useState<number>();
  const [checked, setChecked] = useState(false);
  const right = chosen === question.answerIndex;
  const look = (index: number) =>
    ["room-choice", index === chosen && "is-selected", checked && index === question.answerIndex && "is-correct", checked && index === chosen && !right && "is-wrong"]
      .filter(Boolean)
      .join(" ");
  return (
    <article className="room-practice" aria-labelledby={id}>
      <div className="room-question-head">
        <span>
          {t("room.practiceNumber")} {number}
        </span>
      </div>
      <div id={id} className="room-practice-question">
        {question.question}
      </div>
      <div className="room-options" role="group" aria-labelledby={id}>
        {question.options.map((option, index) => (
          <button
            key={option}
            type="button"
            aria-pressed={index === chosen}
            className={look(index)}
            onClick={() => {
              setChosen(index);
              setChecked(false);
            }}
          >
            <strong>{String.fromCharCode(65 + index)}.</strong>
            <span>{option}</span>
          </button>
        ))}
      </div>
      {checked && (
        <div className={right ? "room-alert is-success" : "room-alert"} role="status">
          <strong>{t(right ? "room.correct" : "room.notQuite")}</strong>
          <p>{question.explanation}</p>
        </div>
      )}
      <div>
        {checked ? (
          <button
            type="button"
            className="room-btn is-compact"
            onClick={() => {
              setChosen(undefined);
              setChecked(false);
            }}
          >
            <RotateCcwIcon size={16} aria-hidden />
            {t("room.tryAgain")}
          </button>
        ) : (
          <button type="button" className="room-btn is-compact" disabled={chosen === undefined} onClick={() => setChecked(true)}>
            <CircleCheckIcon size={16} aria-hidden />
            {t("room.checkAnswer")}
          </button>
        )}
      </div>
    </article>
  );
}

function SlidePages({ slides: { title, slides }, pictureOf }: { slides: Schemas["Slides"] } & Pictures) {
  const { t } = useI18n();
  return (
    <div className="room-panel">
      <div className="room-kicker">{title}</div>
      <Pages label={t("room.slideNavigation")} count={slides.length}>
        {(index) => {
          const slide = slides[index]!;
          const picture = pictureOf(index);
          return (
            <article className={picture ? "room-slide has-picture" : "room-slide"} aria-label={t("room.slideOf", { number: index + 1, count: slides.length })}>
              <div>
                <h3>{slide.title}</h3>
                <ul>
                  {slide.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
              <Illustration key={index} source={picture} title={slide.title} />
            </article>
          );
        }}
      </Pages>
    </div>
  );
}

function SongPlayer({ song, audioOf }: { song: Schemas["Song"]; audioOf: (version: number) => string }) {
  const { t } = useI18n();
  const [number, setNumber] = useState(song.versions[0]?.number);
  const version = song.versions.find((item) => item.number === number);
  return (
    <div className="room-panel">
      <h3>{song.title}</h3>
      {song.versions.length > 1 && (
        <div className="room-media-tabs" role="group" aria-label={t("room.songVersions")}>
          {song.versions.map((item) => (
            <button key={item.number} type="button" aria-pressed={item.number === number} onClick={() => setNumber(item.number)}>
              <Music2Icon size={16} aria-hidden />
              {t("room.version")} {item.number}
            </button>
          ))}
        </div>
      )}
      {version && <Track key={version.number} song={song} cues={version.cues} source={audioOf(version.number)} />}
    </div>
  );
}

function Track({ song, cues, source }: { song: Schemas["Song"]; cues: Schemas["Cue"][]; source: string }) {
  const { t } = useI18n();
  const id = useId();
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [everything, setEverything] = useState(false);
  const lines = song.sections.flatMap((section) => section.lines);
  const { current, focus, finished, countdown } = karaokeAt(cues, position, lines.length);
  const timed = cues.length > 0;
  return (
    <>
      <audio
        controls
        preload="metadata"
        src={source}
        onPlay={() => {
          setPlaying(true);
          setFailed(false);
        }}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
        onSeeked={(event) => setPosition(event.currentTarget.currentTime)}
        onError={() => setFailed(true)}
      />
      {failed && (
        <p className="room-alert" role="alert">
          {t("room.songFailed")}
        </p>
      )}
      {timed && (
        <section className="room-karaoke" aria-label={t("room.karaokeLyrics")}>
          <div role="status">{finished ? t("room.songEnded") : playing && countdown > 0 ? t("room.startingIn", { count: countdown }) : t("room.followTheLyrics")}</div>
          {lines.map(
            (line, index) =>
              Math.abs(index - focus) <= 1 && (
                <p key={index} className={index === current ? "is-current" : index < focus ? "is-past" : undefined} aria-current={index === current ? "true" : undefined}>
                  {line}
                </p>
              ),
          )}
        </section>
      )}
      {timed && (
        <button type="button" className="room-toggle" aria-expanded={everything} aria-controls={id} onClick={() => setEverything(!everything)}>
          <FileTextIcon size={16} aria-hidden />
          {t(everything ? "room.hideFullLyrics" : "room.showFullLyrics")}
        </button>
      )}
      <div id={id} className="room-stanzas" aria-label={t("room.songLyrics")} hidden={timed && !everything}>
        {song.sections.map((section, index) => (
          <div key={index}>
            {section.lines.map((line, at) => (
              <p key={at}>{line}</p>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
