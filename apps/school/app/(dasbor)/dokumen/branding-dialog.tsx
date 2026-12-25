"use client";

/* eslint-disable @next/next/no-img-element -- the logos are data URLs, which the image optimizer cannot serve */
import { Dialog, TextField } from "@imajilearn/ui";
import { ArrowCounterClockwiseIcon, ArrowUUpLeftIcon, EyeIcon, FileTextIcon, ImageIcon, PencilSimpleLineIcon, StampIcon, TrashIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useId, useRef, useState, type DragEvent } from "react";
import { useSchool } from "../school-frame";
import { faintest, letterheadLines, lineLimit, strongest, toDataUrl, useBranding, type Branding } from "./branding";
import { Letterhead, PrincipalSignature, Watermark } from "./letterhead";

const pictureTypes = ["image/jpeg", "image/png", "image/webp"];
const pictureLimit = 2 * 1024 * 1024;

function LogoDrop({ label, src, onChange }: { label: string; src: string | null; onChange: (src: string | null) => void }) {
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const accept = async (file?: File) => {
    if (!file || busy) return;
    if (!pictureTypes.includes(file.type) || file.size > pictureLimit) return setError("Pilih gambar JPG, PNG, atau WebP sampai 2 MB.");
    setError("");
    setBusy(true);
    try {
      onChange(await toDataUrl(file));
    } catch {
      setError("Gambar tidak bisa dibaca. Pilih file lain.");
    }
    setBusy(false);
  };
  const drag = (event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setOver(true);
  };
  return (
    <div className="logo-slot">
      <span className="label">{label}</span>
      <label
        className="logo-drop"
        data-over={over}
        onDragOver={drag}
        onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          void accept(event.dataTransfer.files[0]);
        }}
      >
        <input
          ref={input}
          type="file"
          className="sr-only"
          accept={pictureTypes.join()}
          aria-label={`${label}: ${src ? "ganti gambar" : "pilih gambar"}`}
          aria-describedby={error ? id : undefined}
          aria-invalid={error ? true : undefined}
          onChange={(event) => {
            void accept(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {src ? <img src={src} alt="" /> : <ImageIcon size={26} aria-hidden />}
        <span>
          <UploadSimpleIcon size={15} aria-hidden /> {busy ? "Membaca…" : src ? "Ganti gambar" : "Klik atau seret"}
        </span>
      </label>
      {src && (
        <button
          type="button"
          className="btn btn-small"
          aria-label={`Hapus ${label}`}
          disabled={busy}
          onClick={() => {
            onChange(null);
            input.current?.focus();
          }}
        >
          <TrashIcon size={15} aria-hidden /> Hapus
        </button>
      )}
      {error && (
        <p className="field-error" id={id} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const lineNames = ["Pemerintah daerah atau yayasan", "Dinas atau lembaga", "Nama sekolah", "Alamat dan kontak"];

function Settings() {
  const { school } = useSchool();
  const { branding, save } = useBranding(school);
  const [kept, setKept] = useState(true);
  const [previous, setPrevious] = useState<Branding>();
  const percent = Math.round(branding.opacity * 100);
  const lines = letterheadLines(school, branding);
  const patch = (changes: Partial<Branding>) => {
    setPrevious(undefined);
    setKept(save(changes));
  };
  return (
    // A file that lands next to a slot must not make the browser leave the page.
    <div className="branding" onDragOver={(event) => event.preventDefault()} onDrop={(event) => event.preventDefault()}>
      <div className="branding-layout">
        <div className="branding-controls">
          <label className="check">
            <input type="checkbox" checked={branding.letterhead} onChange={(event) => patch({ letterhead: event.target.checked })} />
            <span>Cetak dengan kop resmi dan watermark</span>
          </label>
          {branding.letterhead && (
            <>
              <section className="form" aria-label="Logo">
                <h2 className="heading">
                  <ImageIcon size={18} aria-hidden /> Logo
                </h2>
                <div className="logo-slots">
                  <LogoDrop label="Logo Kiri (Pemda / Yayasan)" src={branding.leftLogo} onChange={(leftLogo) => patch({ leftLogo })} />
                  <LogoDrop label="Logo Kanan (Sekolah)" src={branding.rightLogo} onChange={(rightLogo) => patch({ rightLogo })} />
                  <LogoDrop label="Watermark Tengah" src={branding.watermark} onChange={(watermark) => patch({ watermark, watermarkFromLogo: !watermark })} />
                </div>
                <p className="muted">JPG, PNG, atau WebP, maksimal 2 MB</p>
              </section>
              <section className="form" aria-label="Watermark">
                <h2 className="heading">
                  <StampIcon size={18} aria-hidden /> Watermark
                </h2>
                <label className="check">
                  <input type="checkbox" checked={branding.watermarkOn} onChange={(event) => patch({ watermarkOn: event.target.checked })} />
                  <span>Tampilkan watermark</span>
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={branding.watermarkFromLogo && !branding.watermark}
                    disabled={!branding.watermarkOn}
                    onChange={(event) => patch(event.target.checked ? { watermarkFromLogo: true, watermark: null } : { watermarkFromLogo: false })}
                  />
                  <span>Gunakan Logo Kanan sebagai watermark</span>
                </label>
                <label className="field">
                  <span className="label">Kepekatan {percent}%</span>
                  <input
                    type="range"
                    min={faintest * 100}
                    max={strongest * 100}
                    value={percent}
                    aria-valuetext={`${percent}%`}
                    disabled={!branding.watermarkOn}
                    onChange={(event) => patch({ opacity: event.target.valueAsNumber / 100 })}
                  />
                </label>
              </section>
              <section className="form" aria-label="Teks kop">
                <h2 className="heading">
                  <FileTextIcon size={18} aria-hidden /> Teks kop
                </h2>
                {lineNames.map((label, index) => (
                  <TextField
                    key={label}
                    label={label}
                    maxLength={lineLimit}
                    value={lines[index]}
                    onChange={(event) => patch({ lines: branding.lines.map((line, i) => (i === index ? event.target.value : line)) })}
                  />
                ))}
              </section>
            </>
          )}
          <section className="form" aria-label="Tanda tangan">
            <h2 className="heading">
              <PencilSimpleLineIcon size={18} aria-hidden /> Tanda tangan
            </h2>
            <TextField label="Nama kepala sekolah (opsional)" maxLength={lineLimit} value={branding.principal} onChange={(event) => patch({ principal: event.target.value })} />
            <TextField label="NIP kepala sekolah (opsional)" maxLength={lineLimit} value={branding.principalId} onChange={(event) => patch({ principalId: event.target.value })} />
          </section>
        </div>
        <section className="branding-preview" aria-label="Pratinjau A4">
          <h2 className="heading">
            <EyeIcon size={18} aria-hidden /> Pratinjau A4
          </h2>
          <div className="branding-paper">
            <div className="document">
              <Watermark />
              <span className="document-stamp">Data contoh — bukan dokumen resmi</span>
              <Letterhead />
              <div className="document-title">
                <strong>SURAT KETERANGAN</strong>
                <p>Nomor: [nomor surat]</p>
              </div>
              <p>Yang bertanda tangan di bawah ini, Kepala Sekolah, menerangkan bahwa:</p>
              <dl className="document-details">
                <div>
                  <dt>Nama</dt>
                  <dd>[Nama siswa]</dd>
                </div>
                <div>
                  <dt>NISN</dt>
                  <dd>[NISN]</dd>
                </div>
                <div>
                  <dt>Kelas</dt>
                  <dd>[Kelas]</dd>
                </div>
              </dl>
              <p>adalah benar siswa yang terdaftar dan aktif mengikuti kegiatan pembelajaran pada tahun ajaran berjalan.</p>
              <p>Surat keterangan ini dibuat untuk digunakan sebagaimana mestinya.</p>
              <PrincipalSignature dateline="[Tempat, tanggal]" />
            </div>
          </div>
        </section>
      </div>
      <div className="row">
        {previous ? (
          <button type="button" className="btn" onClick={() => patch(previous)}>
            <ArrowUUpLeftIcon size={17} aria-hidden /> Urungkan reset
          </button>
        ) : (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setPrevious(branding);
              setKept(save(null));
            }}
          >
            <ArrowCounterClockwiseIcon size={17} aria-hidden /> Reset Bawaan
          </button>
        )}
        {!kept && (
          <p className="field-error" role="alert">
            Browser tidak dapat menyimpan. Perubahan hilang saat halaman dimuat ulang.
          </p>
        )}
      </div>
    </div>
  );
}

export function BrandingDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Kop & watermark" className="branding-dialog" onClose={onClose}>
      <Settings />
    </Dialog>
  );
}
