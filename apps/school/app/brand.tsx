/* eslint-disable @next/next/no-img-element -- small static SVGs gain nothing from the image optimizer */
export function Brand() {
  return (
    <span className="brand">
      <DarkMark size={32} />
      <span>
        ImajiLearn <strong>Sekolah</strong>
      </span>
    </span>
  );
}

export function DarkMark({ size }: { size: number }) {
  return <img src="/brand/imajilearn-school-mark.svg" alt="" width={size} height={size} />;
}

export function LightMark({ size }: { size: number }) {
  return <img src="/brand/imajilearn-school-mark-light.svg" alt="" width={size} height={size} />;
}
