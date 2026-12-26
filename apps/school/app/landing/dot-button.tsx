import Link from "next/link";

const chevron = [2, 1, 0, 1, 2];

/** The dotted arrow marches to the right on hover. */
export function DotButton({ href, plain, children }: { href: string; plain?: boolean; children: string }) {
  return (
    <Link href={href} className="dot-button" data-plain={plain || undefined}>
      <span>{children}</span>
      <span className="dot-arrows" aria-hidden>
        {[3, 2, 1, 0].map((column) => (
          <span key={column} style={{ "--column": column } as React.CSSProperties}>
            {chevron.map((step, row) => (
              <i key={row} style={{ "--step": step } as React.CSSProperties} />
            ))}
          </span>
        ))}
      </span>
    </Link>
  );
}
