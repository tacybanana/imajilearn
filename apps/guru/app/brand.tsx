/* eslint-disable @next/next/no-img-element -- small static SVGs gain nothing from the image optimizer */
export function Wordmark({ width = 150 }: { width?: number }) {
  return <img className="wordmark" src="/brand/imajilearn-wordmark.svg" alt="ImajiLearn" width={width} height={Math.round(width * 0.2136)} />;
}

export function Mascot({ className }: { className?: string }) {
  return <img className={className} src="/brand/mascot-pencil.svg" alt="" width={200} height={270} />;
}
