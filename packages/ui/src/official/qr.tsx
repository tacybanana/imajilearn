import { create } from "qrcode";

/** Draws the code as one SVG path, so it prints sharply at any size. */
export function QrCode({ value, label }: { value: string; label: string }) {
  const { size, data } = create(value, { errorCorrectionLevel: "M" }).modules;
  let path = "";
  data.forEach((dark, index) => {
    if (dark) path += `M${index % size} ${Math.floor(index / size)}h1v1h-1z`;
  });
  const quiet = 4;
  return (
    <svg className="qr" role="img" aria-label={label} viewBox={`${-quiet} ${-quiet} ${size + 2 * quiet} ${size + 2 * quiet}`} shapeRendering="crispEdges">
      <path fill="#fff" d={`M${-quiet} ${-quiet}h${size + 2 * quiet}v${size + 2 * quiet}h${-size - 2 * quiet}z`} />
      <path fill="#000" d={path} />
    </svg>
  );
}
