"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import { FileTextIcon, Music2Icon, PauseIcon, PlayIcon, Repeat2Icon, RotateCcwIcon, Volume2Icon, VolumeXIcon, type LucideIcon } from "lucide-react";
import { useId, useRef, useState, type ComponentProps, type SyntheticEvent } from "react";
import { Mascot } from "../mascot";
import { Projector } from "../projector";
import { karaokeAt, songClock } from "./karaoke";
import "./song-view.css";

type Song = Pick<Schemas["Song"], "title" | "versions"> & { sections: { lines: string[] }[] };

export function SongView({ song, audioOf }: { song: Song; audioOf: (version: number) => string }) {
  const { t } = useI18n();
  const [number, setNumber] = useState(song.versions[0]?.number);
  const version = song.versions.find((item) => item.number === number);
  return (
    <Projector>
      <article className="material-song">
        <h2 data-output-heading tabIndex={-1}>
          {song.title}
        </h2>
        {song.versions.length > 1 && (
          <div className="song-versions" role="group" aria-label={t("studio.songVersions")}>
            {song.versions.map((item) => (
              <button key={item.number} type="button" className="btn" aria-pressed={item.number === number} onClick={() => setNumber(item.number)}>
                <Music2Icon size={18} aria-hidden />
                {t("studio.version")} {item.number}
              </button>
            ))}
          </div>
        )}
        {version && <Karaoke key={version.number} lines={song.sections} cues={version.cues} source={audioOf(version.number)} />}
      </article>
    </Projector>
  );
}

function Karaoke({ lines: sections, cues, source }: { lines: Song["sections"]; cues: Schemas["Cue"][]; source: string }) {
  const { t } = useI18n();
  const audio = useRef<HTMLAudioElement>(null);
  const lyricsId = useId();
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [problem, setProblem] = useState<string>();
  const lines = sections.flatMap((section) => section.lines);
  const { current, focus, finished, countdown } = karaokeAt(cues, position, lines.length);

  const toggle = async () => {
    const player = audio.current!;
    if (!player.paused) return player.pause();
    setProblem(undefined);
    if (player.ended) player.currentTime = 0;
    // The browser refuses when it is stopped again right away, and that is no problem to report.
    await player.play().catch((error: unknown) => (error as Error).name !== "AbortError" && setProblem("studio.audioPlayFailed"));
  };
  const seek = (time: number) => {
    audio.current!.currentTime = time;
    setPosition(time);
  };
  const follow = (event: SyntheticEvent<HTMLAudioElement>) => setPosition(event.currentTarget.currentTime);
  const reload = () => {
    setProblem(undefined);
    setPosition(0);
    setDuration(0);
    audio.current!.load();
  };
  return (
    <>
      <section className="karaoke-stage" aria-label={t("studio.karaokeLyrics")}>
        <p className="karaoke-cue" role="status">
          {finished ? t("studio.done") : playing && countdown > 0 && t("studio.countdown", { count: countdown })}
        </p>
        <div className="karaoke-lyric-window">
          {lines.map(
            (line, index) =>
              Math.abs(index - focus) <= 1 && (
                <p
                  key={index}
                  className={`karaoke-line${index === current ? " is-current" : ""}${index < focus ? " is-past" : ""}`}
                  aria-current={index === current ? "true" : undefined}
                >
                  {line}
                </p>
              ),
          )}
        </div>
        <div className={playing ? "karaoke-buddy is-singing" : "karaoke-buddy"} aria-hidden>
          <Mascot kind="pencil" />
        </div>
      </section>
      <audio
        ref={audio}
        src={source}
        preload="metadata"
        muted={muted}
        loop={loop}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={follow}
        onSeeked={follow}
        onDurationChange={({ currentTarget }) => setDuration(Number.isFinite(currentTarget.duration) ? currentTarget.duration : 0)}
        onError={() => {
          setPlaying(false);
          setProblem("studio.audioLoadFailed");
        }}
      />
      <div className="karaoke-progress">
        <span aria-hidden>{songClock(position)}</span>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.05}
          value={Math.min(position, duration)}
          disabled={!duration}
          aria-label={t("studio.songPosition")}
          aria-valuetext={`${songClock(position)} / ${songClock(duration)}`}
          onChange={(event) => seek(Number(event.target.value))}
        />
        <span aria-hidden>{songClock(duration)}</span>
      </div>
      <div className="karaoke-controls">
        <Control label="studio.restartSong" Icon={RotateCcwIcon} disabled={!duration} onClick={() => seek(0)} />
        <button type="button" className="btn btn-primary karaoke-play" disabled={problem === "studio.audioLoadFailed"} onClick={toggle}>
          {playing ? <PauseIcon size={22} aria-hidden /> : <PlayIcon size={22} aria-hidden />}
          {t(playing ? "studio.pauseSong" : "studio.playSong")}
        </button>
        <Control label={muted ? "studio.unmuteSong" : "studio.muteSong"} Icon={muted ? VolumeXIcon : Volume2Icon} aria-pressed={muted} onClick={() => setMuted(!muted)} />
        <Control label="studio.loop" Icon={Repeat2Icon} aria-pressed={loop} onClick={() => setLoop(!loop)} />
      </div>
      {problem && (
        <div className="song-error" role="alert">
          <p>{t(problem)}</p>
          <button type="button" className="btn" onClick={reload}>
            {t("studio.retryReload")}
          </button>
        </div>
      )}
      <div className="karaoke-all-lyrics">
        <button type="button" className="karaoke-lyrics-toggle" aria-expanded={expanded} aria-controls={lyricsId} onClick={() => setExpanded(!expanded)}>
          <FileTextIcon size={18} aria-hidden />
          {t(expanded ? "studio.hideLyrics" : "studio.showLyrics")}
        </button>
        <div className="karaoke-lyrics-panel" id={lyricsId} data-expanded={expanded} inert={!expanded}>
          <div className="karaoke-lyrics-text">
            {sections.map((section, index) => (
              <div key={index} className="karaoke-stanza">
                {section.lines.map((line, at) => (
                  <p key={at}>{line}</p>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function Control({ label, Icon, ...button }: { label: string; Icon: LucideIcon } & ComponentProps<"button">) {
  const { t } = useI18n();
  return (
    <button type="button" className="icon-btn" aria-label={t(label)} title={t(label)} {...button}>
      <Icon size={21} aria-hidden />
    </button>
  );
}
