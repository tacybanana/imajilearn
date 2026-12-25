"use client";

import { useEffect, useRef, useState } from "react";
import { Notice } from "../states";

/** Returning false means the value was not handled, so the camera offers it again. */
type OnRead = (value: string) => boolean | void;
type Read = (video: HTMLVideoElement) => Promise<string | undefined>;

type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type DetectorClass = { new (options: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> };

/** Uses the browser's own reader where it exists. Safari and Firefox have none, so they load jsQR. */
async function createReader(): Promise<Read> {
  const Native = (window as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (Native && (await Native.getSupportedFormats()).includes("qr_code")) {
    const detector = new Native({ formats: ["qr_code"] });
    return async (video) => (await detector.detect(video))[0]?.rawValue;
  }
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  return async (video) => {
    const scale = Math.min(1, 640 / video.videoWidth);
    canvas.width = video.videoWidth * scale;
    canvas.height = video.videoHeight * scale;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(data, width, height)?.data;
  };
}

function Preview({ onRead, onFail }: { onRead: OnRead; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const handlers = useRef({ onRead, onFail });
  useEffect(() => {
    handlers.current = { onRead, onFail };
  });
  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let previous: string | undefined;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    const start = async () => {
      const element = video.current!;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (stopped) return stop();
      element.srcObject = stream;
      await element.play();
      const read = await createReader();
      const tick = async () => {
        const value = await read(element);
        if (stopped) return;
        // A card held in front of the lens counts once until it leaves the frame.
        if (value !== previous && (!value || handlers.current.onRead(value) !== false)) previous = value;
        timer = setTimeout(() => void tick().catch(fail), 200);
      };
      await tick();
    };
    const fail = () => {
      if (stopped) return;
      stop();
      handlers.current.onFail();
    };
    void start().catch(fail);
    return stop;
  }, []);
  return <video ref={video} className="camera" muted playsInline aria-label="Pratinjau kamera" />;
}

export function Camera({ onRead }: { onRead: OnRead }) {
  const [state, setState] = useState<"off" | "on" | "failed">("off");
  const on = state === "on";
  return (
    <>
      <button type="button" className="btn" onClick={() => setState(on ? "off" : "on")}>
        {on ? "Tutup kamera" : "Buka kamera"}
      </button>
      {on && <Preview onRead={onRead} onFail={() => setState("failed")} />}
      {state === "failed" && <Notice tone="warning">Kamera tidak tersedia atau izin ditolak. Masukkan kode atau gunakan pemindai USB.</Notice>}
    </>
  );
}
