"use client";

import { useI18n } from "@imajilearn/ui";
import { PauseIcon, PlayIcon, RotateCcwIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

type SaveData = Navigator & { connection?: { saveData?: boolean } };

/** Downloads the clip when it comes near the screen, and plays it there unless the visitor saves data or motion. */
export function DemoVideo() {
  const { t } = useI18n();
  const frame = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [source, setSource] = useState<string>();
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [position, setPosition] = useState(0);
  const [length, setLength] = useState(0);

  useEffect(() => {
    const video = player.current!;
    const automatic = !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !(navigator as SaveData).connection?.saveData;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return video.pause();
        setSource(window.matchMedia("(max-width: 720px)").matches ? "/videos/imajilearn-demo-mobile.mp4" : "/videos/imajilearn-demo.mp4");
        video.autoplay = automatic;
        // The browser may refuse, and the play button then stays available.
        if (automatic && video.src) video.play().catch(() => {});
      },
      { rootMargin: "120px 0px" },
    );
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  const toggle = () => (player.current!.paused ? player.current!.play().catch(() => setPlaying(false)) : player.current!.pause());
  const retry = () => {
    setFailed(false);
    player.current!.load();
  };

  return (
    <section className="landing-video-section landing-shell" aria-label={t("video.demo")}>
      <div className="landing-video" ref={frame}>
        <div className="landing-video-controls">
          {failed ? (
            <button type="button" onClick={retry}>
              <RotateCcwIcon size={18} aria-hidden />
              {t("retry")}
            </button>
          ) : (
            <button type="button" onClick={toggle} disabled={!source} aria-label={t(playing ? "video.pauseLabel" : "video.playLabel")}>
              {playing ? <PauseIcon size={18} aria-hidden /> : <PlayIcon size={18} aria-hidden />}
              {t(playing ? "video.pause" : "video.play")}
            </button>
          )}
          <button type="button" onClick={() => (player.current!.muted = !muted)} disabled={!source} aria-pressed={!muted}>
            {muted ? <VolumeXIcon size={18} aria-hidden /> : <Volume2Icon size={18} aria-hidden />}
            {t(muted ? "video.unmute" : "video.mute")}
          </button>
        </div>
        <video
          ref={player}
          src={source}
          poster="/videos/imajilearn-demo-poster.jpg"
          width="1280"
          height="800"
          muted={muted}
          loop
          playsInline
          preload="none"
          aria-label={t("video.description")}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
          onLoadedMetadata={(event) => setLength(event.currentTarget.duration)}
          onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
          onError={() => setFailed(true)}
        />
        <div className="landing-video-progress">
          <span aria-hidden>{clock(position)}</span>
          <input
            type="range"
            min="0"
            max={length}
            step="0.1"
            value={Math.min(position, length)}
            disabled={!length}
            aria-label={t("video.position")}
            aria-valuetext={t("video.positionValue", { current: clock(position), duration: clock(length) })}
            onChange={(event) => (player.current!.currentTime = event.target.valueAsNumber)}
          />
          <span aria-hidden>{clock(length)}</span>
        </div>
        {failed && <p role="status">{t("video.error")}</p>}
      </div>
    </section>
  );
}
