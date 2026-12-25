/* eslint-disable @next/next/no-img-element -- both themes ship in the HTML and CSS shows one */
export function Logo() {
  return (
    <span className="logo" aria-hidden>
      <img src="/brand/imajilearn-school-mark-light.svg" alt="" className="on-dark" />
      <img src="/brand/imajilearn-school-mark.svg" alt="" className="on-light" />
    </span>
  );
}
