"use client";

import { useI18n } from "@imajilearn/ui";
import { ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { Projector } from "../projector";
import type { Visual } from "./visual/kit";
import { Scene } from "./visual/scene";
import "./visual-view.css";

export function VisualView({ visual }: { visual: Visual }) {
  return (
    <Projector>
      <article className="material-visual">
        <h2 data-output-heading tabIndex={-1}>
          {visual.title}
        </h2>
        {visual.kind === "photosynthesis" ? <Steps visual={visual} /> : <Scene visual={visual} />}
      </article>
    </Projector>
  );
}

function Steps({ visual }: { visual: Visual }) {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const { steps } = visual;
  return (
    <>
      <Scene key={active} visual={visual} step={steps[active]} />
      <nav className="visual-lesson-nav" aria-label={t("studio.photosynthesisSteps")}>
        <button type="button" className="visual-quiet-button" disabled={active === 0} aria-label={t("studio.previous")} onClick={() => setActive(active - 1)}>
          <ArrowLeftIcon size={19} aria-hidden />
          <span>{t("studio.previous")}</span>
        </button>
        <div className="visual-step-picker visual-disclosure">
          <button type="button" className="visual-quiet-button" popoverTarget="visual-steps" style={{ anchorName: "--visual-steps" } as React.CSSProperties}>
            <span className="sr-only">
              {t("studio.chooseVisualStep")} {active + 1} {t("studio.of")} {steps.length}.
            </span>
            <span aria-hidden>
              {active + 1} / {steps.length}
            </span>
            <ChevronDownIcon size={16} aria-hidden />
          </button>
          <ol id="visual-steps" popover="auto" className="visual-step-list visual-disclosure-panel" aria-label={t("studio.allSteps")}>
            {steps.map(({ label }, index) => (
              <li key={label}>
                <button
                  type="button"
                  className="visual-quiet-button"
                  aria-current={index === active ? "step" : undefined}
                  popoverTarget="visual-steps"
                  popoverTargetAction="hide"
                  onClick={() => setActive(index)}
                >
                  <span>{index + 1}</span>
                  {label}
                </button>
              </li>
            ))}
          </ol>
        </div>
        <button type="button" className="visual-quiet-button" disabled={active === steps.length - 1} aria-label={t("studio.next")} onClick={() => setActive(active + 1)}>
          <span>{t("studio.next")}</span>
          <ArrowRightIcon size={19} aria-hidden />
        </button>
      </nav>
    </>
  );
}
