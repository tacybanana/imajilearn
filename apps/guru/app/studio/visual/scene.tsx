"use client";

import { useI18n } from "@imajilearn/ui";
import { RotateCwIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Step, View, Visual } from "./kit";
import { placeLabels } from "./labels";
import type { Viewer } from "./viewer";

/** An interactive model with its labels, the way back, and an explanation of the chosen part. */
export function Scene({ visual, step }: { visual: Visual; step?: Step }) {
  const { t } = useI18n();
  const stage = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer>(undefined);
  const labels = useRef<(HTMLButtonElement | null)[]>([]);
  const leaders = useRef<(SVGGElement | null)[]>([]);
  const [views, setViews] = useState<View[]>();
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<Record<number, number>>({});
  const [apart, setApart] = useState<Record<number, number>>({});
  const [failed, setFailed] = useState(false);
  const press = useRef<(pin: number) => void>(() => {});
  const turnLabel = t("studio.modelHint");

  useEffect(() => {
    let live = true;
    // The 3D code is large, so only this screen loads it.
    Promise.all([import("./viewer"), import("./scenes")]).then(
      ([{ createViewer }, { viewsOf }]) => {
        const host = stage.current;
        if (!live || !host) return;
        const views = viewsOf(visual, step);
        let shown = views[0]!;
        const made = createViewer(host, {
          views,
          label: turnLabel,
          onPick: (pin) => press.current(pin),
          onShow: setIndex,
          onFrame: (spots, moving) => {
            shown = views.find(({ group }) => group.visible) ?? shown;
            const placed = placeLabels(
              spots.map((spot, at) => ({ spot: { ...spot, hidden: spot.hidden || moving }, pin: shown.pins[at]!, width: labels.current[at]?.offsetWidth ?? 0 })),
              host.clientWidth,
              host.clientHeight,
            );
            placed.forEach((label, at) => {
              const [button, leader] = [labels.current[at], leaders.current[at]];
              if (!button || !leader) return;
              button.style.visibility = leader.style.visibility = label ? "visible" : "hidden";
              if (!label) return;
              button.style.left = `${label.left}px`;
              button.style.top = `${label.top}px`;
              leader.firstElementChild!.setAttribute("d", label.path);
              leader.lastElementChild!.setAttribute("cx", String(spots[at]!.x));
              leader.lastElementChild!.setAttribute("cy", String(spots[at]!.y));
            });
          },
        });
        viewer.current = made;
        setViews(views);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
      viewer.current?.dispose();
      viewer.current = undefined;
    };
  }, [visual, step, turnLabel]);

  const view = views?.[index];
  const pin = view?.pins[chosen[index] ?? -1];
  const spread = apart[index] ?? 0;
  const open = (to: number, through?: number) => {
    // The label that had focus disappears with its view.
    stage.current?.focus({ preventScroll: true });
    viewer.current?.open(to, through);
  };
  useEffect(() => {
    press.current = (at) => {
      const go = view?.pins[at]?.go;
      if (go !== undefined) open(go, at);
      else setChosen({ ...chosen, [index]: at });
    };
  });
  // New labels have to be measured before they find their place.
  useEffect(() => viewer.current?.separate(spread), [views, index, spread]);

  const path: number[] = [];
  for (let at: number | undefined = view ? index : undefined; at !== undefined; at = views![at]!.parent) path.unshift(at);
  if (failed) {
    return (
      <p className="field-error" role="alert">
        {t("studio.modelLoadFailed")}
      </p>
    );
  }
  return (
    <figure className="visual-specimen visual-photo-specimen visual-scene" aria-busy={!view}>
      <nav className="visual-location" aria-label={t("studio.positionOnModel")}>
        {path.map((at) =>
          at === index ? (
            <strong key={at} aria-current="location">
              {views![at]!.name}
            </strong>
          ) : (
            <div key={at}>
              <button type="button" className="visual-quiet-button" onClick={() => open(at)}>
                {views![at]!.name}
              </button>
              <span aria-hidden>›</span>
            </div>
          ),
        )}
      </nav>
      <div className="visual-stage visual-scene-stage" ref={stage} tabIndex={-1}>
        <svg className="visual-scene-leaders" aria-hidden>
          {view?.pins.map((_, at) => (
            <g key={`${index}-${at}`} ref={(node) => void (leaders.current[at] = node)} className={at === chosen[index] ? "leader is-selected" : "leader"}>
              <path />
              <circle r="3.7" />
            </g>
          ))}
        </svg>
        {view?.pins.map(({ label, go }, at) => (
          <button
            key={`${index}-${at}`}
            ref={(node) => void (labels.current[at] = node)}
            type="button"
            className="visual-scene-pin"
            style={{ visibility: "hidden" }}
            title={label}
            aria-label={go === undefined ? undefined : t("studio.openNamed", { name: label.toLowerCase() })}
            aria-pressed={go === undefined ? at === chosen[index] : undefined}
            onClick={() => press.current(at)}
          >
            {label}
            {go !== undefined && " ↗"}
          </button>
        ))}
        {view && (
          <div className="visual-scene-controls">
            {view.slider && (
              <label className="visual-scene-range">
                <span>{view.slider.label}</span>
                <input type="range" min={0} max={100} value={Math.round(spread * 100)} onChange={(event) => setApart({ ...apart, [index]: Number(event.target.value) / 100 })} />
              </label>
            )}
            <button type="button" className="btn visual-scene-turn" aria-label={t("studio.rotateModel")} onClick={() => viewer.current?.turn()}>
              <RotateCwIcon size={17} aria-hidden />
            </button>
          </div>
        )}
      </div>
      {view && (
        <figcaption className="visual-caption" role="status" aria-atomic>
          <div className="visual-caption-copy">
            <strong>{pin?.label ?? view.caption ?? view.name}</strong>
            <p>{pin?.info ?? view.detail}</p>
          </div>
        </figcaption>
      )}
    </figure>
  );
}
