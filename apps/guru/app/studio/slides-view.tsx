"use client";

import { api, ApiError, call, type Schemas } from "@imajilearn/api-client";
import { useAction, useErrorText, useI18n } from "@imajilearn/ui";
import { ChevronLeftIcon, ChevronRightIcon, Maximize2Icon, Minimize2Icon, RefreshCwIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Projector } from "../projector";
import { isWorking } from "./kinds";
import { loadMedia } from "./load";
import { Narration } from "./narration";
import { pictureOf as savedPicture } from "./result";
import "./slides-view.css";

type Detail = Schemas["MediaDetail"];
type Props = {
  deck: Schemas["Slides"];
  pictureOf: (index: number) => string | undefined;
  /** Saved slides of a teacher, whose pictures can be drawn again. */
  media?: Detail;
};

export function SlidesView({ deck, pictureOf, media: saved }: Props) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [media, setMedia] = useState(saved);
  const total = deck.slides.length;
  const slide = deck.slides[index]!;
  const picture = media ? savedPicture(media, index) : pictureOf(index);
  const busy = isWorking(media);
  const go = (next: number) => {
    setZoomed(false);
    setIndex(next);
  };
  return (
    <Projector toolbar={<Narration key={index} title={slide.title} paragraphs={slide.points} label="studio.readSlideAloud" unsupported="studio.slideSpeechUnsupported" />}>
      <article className="material-slides">
        <section
          key={index}
          className={`material-slide${zoomed ? " material-slide-zoomed" : ""}${picture ? "" : " material-slide-text-only"}`}
          aria-label={t("studio.slideProgress", { count: index + 1, total })}
        >
          <div className="material-slide-text">
            <h3>{slide.title}</h3>
            <ul>
              {slide.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
          {picture && (
            <button
              type="button"
              className="material-slide-image"
              aria-expanded={zoomed}
              aria-label={t(zoomed ? "studio.shrinkIllustration" : "studio.enlargeIllustration")}
              onClick={() => setZoomed(!zoomed)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a private picture from the API, already in its final size */}
              <img src={picture} alt={`${t("studio.illustrationPrefix")}${slide.title}`} width={1024} height={576} />
              <span className="material-slide-image-control" aria-hidden>
                {zoomed ? <Minimize2Icon size={18} /> : <Maximize2Icon size={18} />}
              </span>
            </button>
          )}
        </section>
        <div className="material-slide-controls">
          <div className="material-slide-pagination">
            <button type="button" className="btn" aria-label={t("studio.previousSlide")} disabled={busy || index === 0} onClick={() => go(index - 1)}>
              <ChevronLeftIcon size={20} aria-hidden />
            </button>
            <output aria-label={t("studio.slideNumber")}>
              {index + 1} / {total}
            </output>
            <button type="button" className="btn" aria-label={t("studio.nextSlide")} disabled={busy || index === total - 1} onClick={() => go(index + 1)}>
              <ChevronRightIcon size={20} aria-hidden />
            </button>
          </div>
          {picture && media && <Redraw media={media} index={index} onChange={setMedia} />}
        </div>
      </article>
    </Projector>
  );
}

function Redraw({ media, index, onChange }: { media: Detail; index: number; onChange: (media: Detail) => void }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const { run, busy: sending, error } = useAction();
  const working = isWorking(media);
  const { id } = media;
  useEffect(() => {
    if (!working) return;
    // One missed answer does not matter, the next one comes soon.
    const timer = setInterval(() => loadMedia(id).then(onChange, () => {}), 1500);
    return () => clearInterval(timer);
  }, [working, id, onChange]);
  const redraw = () =>
    run(async () => {
      await call(api.POST("/api/v1/media/{id}/pictures/{position}/redraw", { params: { path: { id, position: index } } }));
      onChange(await loadMedia(id));
    });
  const busy = sending || working;
  const problem = error ?? (!busy && media.problem ? new ApiError(0, media.problem.code, media.problem.message) : undefined);
  return (
    <>
      <div className="material-slide-actions">
        <button type="button" className="btn material-slide-regenerate" disabled={busy || media.redraws === 0} aria-busy={busy} onClick={redraw}>
          <RefreshCwIcon size={18} className={busy ? "is-busy" : undefined} aria-hidden />
          {t(busy ? "studio.generatingIllustration" : "studio.regenerateIllustration")}
        </button>
        <p className="material-slide-regeneration-limit" role="status">
          {t("studio.remainingSlideRegenerations", { count: media.redraws })}
        </p>
      </div>
      {problem && (
        <p className="field-error" role="alert">
          {errorText(problem)}
        </p>
      )}
    </>
  );
}
