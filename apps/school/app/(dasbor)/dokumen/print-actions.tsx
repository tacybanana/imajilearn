"use client";

import { PrinterIcon, StampIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useSession } from "../school-frame";
import { BrandingDialog } from "./branding-dialog";
import { Watermark } from "./letterhead";

/** The buttons in the top bar of every page that can be printed. */
export function PrintActions({ label = "Cetak A4" }: { label?: string }) {
  const { school } = useSession();
  const [open, setOpen] = useState(false);
  if (!school) return null;
  return (
    <>
      <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <StampIcon size={17} aria-hidden /> Atur Kop & Watermark
      </button>
      <button type="button" className="btn" onClick={() => window.print()}>
        <PrinterIcon size={17} aria-hidden /> {label}
      </button>
      {open && <BrandingDialog onClose={() => setOpen(false)} />}
      <Watermark page />
    </>
  );
}
