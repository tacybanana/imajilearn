"use client";

import { useEffect, useRef } from "react";

const gap = 6;
const reach = 80;

/** Prints the name edge to edge and keeps one dot per cell, sized by how much ink the cell holds. */
function sample(width: number, height: number, family: string) {
  const page = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
  page.font = `700 100px ${family}`;
  const box = page.measureText("imajilearn");
  const size = (100 * width) / (box.actualBoundingBoxLeft + box.actualBoundingBoxRight);
  page.font = `700 ${size}px ${family}`;
  page.fillText("imajilearn", (box.actualBoundingBoxLeft * size) / 100, (box.actualBoundingBoxAscent * size) / 100 + gap);
  const { data } = page.getImageData(0, 0, width, height);
  const dots: { x: number; y: number; r: number }[] = [];
  for (let y = 0; y + gap <= height; y += gap) {
    for (let x = 0; x + gap <= width; x += gap) {
      let ink = 0;
      for (let dy = 1; dy < gap; dy += 2) for (let dx = 1; dx < gap; dx += 2) ink += data[((y + dy) * width + x + dx) * 4 + 3]!;
      if (ink > 0) dots.push({ x: x + gap / 2, y: y + gap / 2, r: gap * 0.47 * Math.sqrt(ink / (9 * 255)) });
    }
  }
  return dots;
}

export function Wordmark() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const page = canvas.getContext("2d")!;
    let dots: ReturnType<typeof sample> = [];
    let pointer: { x: number; y: number } | undefined;
    let frame = 0;

    const draw = () => {
      const style = getComputedStyle(canvas);
      const scale = Math.min(devicePixelRatio, 2);
      page.setTransform(scale, 0, 0, scale, 0, 0);
      page.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      for (const near of [false, true]) {
        page.fillStyle = near ? style.accentColor : style.color;
        page.beginPath();
        for (const { x, y, r } of dots) {
          const dx = pointer ? x - pointer.x : reach;
          const dy = pointer ? y - pointer.y : reach;
          const distance = Math.hypot(dx, dy);
          if (distance < reach !== near) continue;
          const push = near ? (1 - distance / reach) ** 2 * 14 : 0;
          const px = x + (dx / (distance || 1)) * push;
          const py = y + (dy / (distance || 1)) * push;
          page.moveTo(px + r, py);
          page.arc(px, py, r, 0, 7);
        }
        page.fill();
      }
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const fit = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width) return;
      const scale = Math.min(devicePixelRatio, 2);
      Object.assign(canvas, { width: width * scale, height: height * scale });
      dots = sample(width, height, getComputedStyle(canvas).fontFamily);
      schedule();
    };
    const move = (event: PointerEvent) => {
      pointer = event.type === "pointerleave" ? undefined : { x: event.offsetX, y: event.offsetY };
      schedule();
    };
    const resized = new ResizeObserver(fit);
    const themed = new MutationObserver(schedule);
    // The canvas cannot ask for a font itself, so load it before measuring.
    void document.fonts.load(`700 100px ${getComputedStyle(canvas).fontFamily}`).then(() => resized.observe(canvas));
    themed.observe(canvas.closest("[data-theme]")!, { attributes: true, attributeFilter: ["data-theme"] });
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", move);
    return () => {
      resized.disconnect();
      themed.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", move);
    };
  }, []);
  return <canvas ref={ref} className="wordmark" aria-hidden />;
}
