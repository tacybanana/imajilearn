"use client";

import { api, call } from "@imajilearn/api-client";
import { Form } from "@imajilearn/ui";
import { SealCheckIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useSchool } from "../school-frame";

const explain = {
  missing: "Isi dan simpan NPSN di atas sebelum mengirim bukti.",
  unverified: "Kirim bukti supaya NPSN tampil di kop cetak dan laporan, dan tidak dapat dipakai sekolah lain.",
  pending: "Bukti sudah dikirim dan menunggu diperiksa. Hasilnya dikirim lewat email.",
  rejected: "Bukti terakhir belum dapat diterima.",
  verified: "NPSN sudah diperiksa. Mengubah nama sekolah atau NPSN membatalkan verifikasi ini.",
} as const;

export function NpsnProof() {
  const { school, reload } = useSchool();
  const { npsnStatus: status, npsnReason: reason } = school;
  return (
    <section className="card stack" aria-labelledby="verifikasi-npsn">
      <h2 className="heading" id="verifikasi-npsn">
        <SealCheckIcon size={18} aria-hidden /> Verifikasi NPSN
        {status === "verified" && <span className="badge badge-success">Terverifikasi</span>}
        {status === "pending" && <span className="badge badge-accent">Menunggu diperiksa</span>}
      </h2>
      <p>{explain[status]}</p>
      {reason && <p role="status">Alasan: {reason}</p>}
      {status !== "missing" && status !== "verified" && (
        <Form
          key={status}
          onSubmit={async (data) => {
            // openapi-fetch turns a body into JSON unless it is told how to send it.
            await call(api.POST("/api/v1/school/npsn-proof", { body: data as never, bodySerializer: (body: unknown) => body as FormData }));
            reload();
          }}
        >
          {({ busy, field }) => (
            <>
              <label className="field">
                <span>Surat keterangan sekolah atau tangkapan layar Dapodik</span>
                <input className="input" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" required aria-describedby="bukti-npsn" />
              </label>
              {field("file") && (
                <p className="field-error" role="alert">
                  {field("file")}
                </p>
              )}
              <p className="muted" id="bukti-npsn">
                PDF, JPG, atau PNG, paling besar 5 MB. Tutupi data pribadi yang tidak perlu. Hanya pengelola ImajiLearn yang membukanya, dan berkasnya dihapus setelah diputuskan.
              </p>
              <button className="btn btn-primary" disabled={busy}>
                <UploadSimpleIcon size={18} aria-hidden /> {busy ? "Mengirim…" : status === "pending" ? "Ganti bukti" : "Kirim bukti"}
              </button>
            </>
          )}
        </Form>
      )}
    </section>
  );
}
