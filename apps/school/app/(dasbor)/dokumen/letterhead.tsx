"use client";

/* eslint-disable @next/next/no-img-element -- the logos are data URLs, which the image optimizer cannot serve */
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSchool } from "../school-frame";
import { letterheadLines, useBranding, watermarkOf } from "./branding";
import "./documents.css";

const Logo = ({ src }: { src: string | null }) => <span className="letterhead-logo">{src && <img src={src} alt="" decoding="sync" />}</span>;

export function Letterhead({ fallback }: { fallback?: ReactNode }) {
  const { school } = useSchool();
  const { branding } = useBranding(school);
  if (!branding.letterhead) return fallback;
  const [first, second, name, contact] = letterheadLines(school, branding);
  return (
    <header className="letterhead">
      <Logo src={branding.leftLogo} />
      <div>
        <span>{first}</span>
        <span>{second}</span>
        <strong>{name}</strong>
        <small>{contact}</small>
      </div>
      <Logo src={branding.rightLogo} />
    </header>
  );
}

/** Behind one sheet, or with `page` behind every printed sheet. */
export function Watermark({ page }: { page?: boolean }) {
  const { school } = useSchool();
  const { branding } = useBranding(school);
  const src = watermarkOf(branding);
  if (!src) return null;
  const image = <img className={page ? "watermark-page" : "watermark"} src={src} alt="" aria-hidden decoding="sync" style={{ opacity: branding.opacity }} />;
  return page ? createPortal(image, document.body) : image;
}

export function PrincipalSignature({ dateline }: { dateline?: string }) {
  const { school } = useSchool();
  const { principal, principalId } = useBranding(school).branding;
  if (!principal.trim()) return null;
  return (
    <div className="signature">
      <p>
        {dateline && (
          <>
            {dateline}
            <br />
          </>
        )}
        Kepala Sekolah
      </p>
      <strong>{principal}</strong>
      {principalId.trim() && <span>NIP {principalId}</span>}
    </div>
  );
}
