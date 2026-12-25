"use client";

import { useI18n } from "@imajilearn/ui";
import { ArrowLeftIcon, ArrowRightIcon, BookOpenIcon, BoxIcon, ClipboardListIcon, MusicIcon, PauseIcon, PlayIcon, PresentationIcon, SchoolIcon } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { lyrics, slideTitles } from "./sample";
import { sheetKinds, sheets, type SheetKind } from "./sheets";

const photo = { alt: "", width: 1200, height: 900, sizes: "(max-width: 860px) 90vw, 560px" };

function ReadingPreview() {
  const { t } = useI18n();
  const [answer, setAnswer] = useState<number>();
  const correct = answer === 1;
  return (
    <div className="preview-reading">
      <Image src="/demo/bacaan-fotosintesis-1.webp" {...photo} alt="" />
      <fieldset>
        <legend>{t("landing.quiz")}</legend>
        <div className="preview-options">
          {[0, 1, 2].map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={answer === option}
              data-result={answer === option ? (correct ? "right" : "wrong") : undefined}
              onClick={() => setAnswer(option)}
            >
              {t(`landing.quizOption${option + 1}`)}
            </button>
          ))}
        </div>
        <p role="status">{answer !== undefined && t(correct ? "landing.quizRight" : "landing.quizWrong")}</p>
      </fieldset>
    </div>
  );
}

function SlidesPreview() {
  const { t } = useI18n();
  const [slide, setSlide] = useState(0);
  const last = slideTitles.length - 1;
  return (
    <div className="preview-slides">
      <div className="preview-screen">
        {slideTitles.map((title, index) => (
          <Image key={title} src={`/demo/slide-fotosintesis-${index + 1}.webp`} {...photo} alt="" data-active={index === slide ? "" : undefined} />
        ))}
        <p lang="id" aria-live="polite">
          {slideTitles[slide]}
        </p>
      </div>
      <div className="preview-stepper">
        <button type="button" disabled={slide === 0} onClick={() => setSlide(slide - 1)} aria-label={t("landing.previousSlide")}>
          <ArrowLeftIcon size={20} aria-hidden />
        </button>
        <span>
          {slide + 1} / {slideTitles.length}
        </span>
        <button type="button" disabled={slide === last} onClick={() => setSlide(slide + 1)} aria-label={t("landing.nextSlide")}>
          <ArrowRightIcon size={20} aria-hidden />
        </button>
      </div>
    </div>
  );
}

function SongPreview() {
  const { t } = useI18n();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [line, setLine] = useState(0);

  async function toggle() {
    const player = audio.current!;
    if (!player.paused) return player.pause();
    setFailed(false);
    try {
      await player.play();
    } catch (error) {
      // Switching tabs interrupts a pending play(), which is not a failure.
      if ((error as DOMException).name !== "AbortError") setFailed(true);
    }
  }

  return (
    <div className="preview-song" data-playing={playing ? "" : undefined}>
      <audio
        ref={audio}
        src="/demo/rahasia-daun-hijau.mp3"
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setLine(0)}
        onTimeUpdate={({ currentTarget }) =>
          setLine(
            Math.max(
              0,
              lyrics.findLastIndex(([start]) => start <= currentTarget.currentTime),
            ),
          )
        }
      />
      <div className="preview-bars" aria-hidden>
        {Array.from({ length: 13 }, (_, index) => (
          <i key={index} style={{ "--bar": index } as CSSProperties} />
        ))}
      </div>
      <div className="preview-lyrics" lang="id">
        <strong>{lyrics[line]![1]}</strong>
        <span>{lyrics[line + 1]?.[1]}</span>
      </div>
      <button type="button" className="landing-button" onClick={toggle}>
        {playing ? <PauseIcon size={18} aria-hidden /> : <PlayIcon size={18} aria-hidden />}
        {t(playing ? "landing.pauseSong" : "landing.playSong")}
      </button>
      {failed && <p role="alert">{t("landing.songError")}</p>}
    </div>
  );
}

function CubePreview() {
  const { t } = useI18n();
  const [fold, setFold] = useState(35);
  const [turn, setTurn] = useState(-32);
  return (
    <div className="preview-cube">
      <div className="cube-view" aria-hidden>
        <div className="cube" style={{ "--fold": fold / 100, "--turn": `${turn}deg` } as CSSProperties}>
          <i className="cube-base" />
          <i className="cube-left" />
          <i className="cube-right" />
          <i className="cube-front" />
          <div className="cube-back">
            <i />
            <i className="cube-top" />
          </div>
        </div>
      </div>
      <div className="preview-sliders">
        <label>
          {t("landing.foldCube")}
          <input type="range" min="0" max="100" value={fold} onChange={(event) => setFold(event.target.valueAsNumber)} />
        </label>
        <label>
          {t("landing.turnCube")}
          <input type="range" min="-180" max="180" value={turn} onChange={(event) => setTurn(event.target.valueAsNumber)} />
        </label>
      </div>
    </div>
  );
}

function SheetPreview() {
  const { t } = useI18n();
  const [kind, setKind] = useState<SheetKind>("crossword");
  return (
    <div className="preview-sheets">
      <svg key={kind} viewBox="0 0 260 208" role="img" aria-label={t(`landing.sheet.${kind}`)}>
        {sheets[kind]}
      </svg>
      <div className="preview-options">
        {sheetKinds.map((id) => (
          <button key={id} type="button" aria-pressed={id === kind} onClick={() => setKind(id)}>
            {t(`landing.sheet.${id}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

const marks = "HSIA";
const students = ["Ayu", "Bima", "Citra", "Dimas", "Eka"];

function ClassPreview() {
  const { t } = useI18n();
  const [roll, setRoll] = useState("HHSHH");
  const advance = (index: number) => setRoll(roll.slice(0, index) + marks[(marks.indexOf(roll.charAt(index)) + 1) % marks.length] + roll.slice(index + 1));
  return (
    <div className="preview-class">
      <p>{t("landing.sampleData")}</p>
      <ul>
        {students.map((name, index) => (
          <li key={name}>
            <button type="button" data-status={roll[index]} onClick={() => advance(index)}>
              <span>{name}</span>
              <b>{t(`attendance.${roll[index]}`)}</b>
            </button>
          </li>
        ))}
      </ul>
      <p role="status">{t("landing.presentCount", { count: roll.split("H").length - 1, total: students.length })}</p>
    </div>
  );
}

const features = [
  { id: "reading", Icon: BookOpenIcon, title: "reading", detail: "landing.readHint", Preview: ReadingPreview },
  { id: "slides", Icon: PresentationIcon, title: "slides", detail: "landing.slidesHint", Preview: SlidesPreview },
  { id: "song", Icon: MusicIcon, title: "song", detail: "landing.songHint", Preview: SongPreview },
  { id: "visual", Icon: BoxIcon, title: "visual", detail: "landing.visualHint", Preview: CubePreview },
  { id: "sheets", Icon: ClipboardListIcon, title: "landing.sheets", detail: "landing.sheetsHint", Preview: SheetPreview },
  { id: "classroom", Icon: SchoolIcon, title: "landing.classroom", detail: "landing.classroomHint", Preview: ClassPreview },
];

export function Showcase() {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const tabs = useRef<HTMLDivElement>(null);
  const { id, title, detail, Preview } = features[active]!;

  function onKeyDown(event: KeyboardEvent) {
    const count = features.length;
    const target = { ArrowRight: (active + 1) % count, ArrowLeft: (active + count - 1) % count, Home: 0, End: count - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setActive(target);
    (tabs.current!.children[target] as HTMLElement).focus();
  }

  return (
    <section className="landing-section landing-shell" id="fitur" aria-labelledby="fitur-title">
      <h2 id="fitur-title">{t("landing.features")}</h2>
      <div className="showcase-tabs" role="tablist" aria-labelledby="fitur-title" ref={tabs} onKeyDown={onKeyDown}>
        {features.map((feature, index) => (
          <button
            key={feature.id}
            type="button"
            role="tab"
            id={`tab-${feature.id}`}
            aria-controls="showcase-panel"
            aria-selected={index === active}
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
          >
            <feature.Icon size={18} aria-hidden />
            {t(feature.title)}
          </button>
        ))}
      </div>
      <div className="showcase-panel" role="tabpanel" id="showcase-panel" aria-labelledby={`tab-${id}`} data-feature={id}>
        <div className="showcase-content" key={id}>
          <div className="showcase-copy">
            <h3>{t(title)}</h3>
            <p>{t(detail)}</p>
          </div>
          <Preview />
        </div>
      </div>
    </section>
  );
}
