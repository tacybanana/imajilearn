"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RequireAccount, signOut, useAccount } from "./account";
import { useFragment } from "./auth";
import { Form, TextField, text } from "./controls";
import { longDate } from "./format";
import { useAction, useLoad } from "./hooks";
import { loginPath } from "./return-path";
import { Loading, Notice } from "./states";

export type Role = Schemas["School"]["role"];

export const roleLabel: Record<Role, string> = { ADMIN: "Admin", OPERATOR: "Operator", TEACHER: "Guru" };

/** Policy version 2.0. Changing what a school can read needs a new version in the API as well. */
export function DataConsent({ founder }: { founder?: boolean }) {
  return (
    <div className="consent">
      <p>
        <strong>Data yang dapat dilihat admin dan operator sekolah</strong>
      </p>
      <ul>
        <li>Nama, email, peran, dan tanggal bergabung Anda.</li>
        <li>Daftar siswa, jadwal, nilai, presensi, dan jurnal yang dicatat di Kelas Resmi. Guru hanya mengakses kelas yang ditugaskan kepadanya.</li>
        <li>Salinan dokumen yang Anda ajukan.</li>
      </ul>
      <p>
        <strong>Data yang tetap privat</strong>
      </p>
      <ul>
        <li>Isi materi, LKPD, dan naskah yang tidak Anda ajukan.</li>
        <li>Daftar siswa, nilai, dan presensi di ruang kelas pribadi.</li>
      </ul>
      <p>Data Kelas Resmi dan laporan terkunci tetap menjadi arsip sekolah saat penugasan atau keanggotaan berakhir.</p>
      <label className="check">
        <input type="checkbox" name="consent" required />
        <span>{founder ? "Saya menyetujui ketentuan data ini dan menjadi admin sekolah." : "Saya menyetujui sekolah melihat data tersebut."}</span>
      </label>
    </div>
  );
}

/** `title` is the page heading in Guru. School already shows one in its top bar. */
export function JoinScreen({ title }: { title?: boolean }) {
  return (
    <RequireAccount>
      {title && <h1>Gabung sekolah</h1>}
      <Join />
    </RequireAccount>
  );
}

const tokenIn = (link: string) => new URLSearchParams(link.slice(link.indexOf("#") + 1)).get("undangan");

function Join() {
  const router = useRouter();
  const { me } = useAccount();
  const token = useFragment("undangan");
  const { run, busy } = useAction();
  const { data: offer, error } = useLoad(token ? `offer:${token}` : null, () => call(api.POST("/api/v1/invitations/preview", { body: { token: token! } })));
  if (token === undefined || (token && !offer && !error)) return <Loading label="Membuka undangan…" />;
  if (offer) {
    return (
      <Form
        onSubmit={async () => {
          await call(api.POST("/api/v1/invitations/claim", { body: { token: token!, consentVersion: offer.consentVersion } }));
          router.replace("/beranda");
        }}
      >
        {({ busy: joining }) => (
          <>
            <Notice>
              {offer.schoolName} mengundang {me.email} sebagai {roleLabel[offer.role]}. Berlaku sampai {longDate(offer.expiresAt)}.
            </Notice>
            <DataConsent />
            <button className="btn btn-primary" disabled={joining}>
              {joining ? "Mengirim…" : "Gabung sekolah"}
            </button>
          </>
        )}
      </Form>
    );
  }
  if (error?.code === "INVITATION_EMAIL_MISMATCH") {
    const switchAccount = () => run(signOut).then((ok) => ok && window.location.replace(loginPath(`/gabung#undangan=${token}`)));
    return (
      <>
        <Notice tone="danger">{error.message}</Notice>
        <div className="actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={switchAccount}>
            Ganti akun
          </button>
          <Link href="/beranda">Kembali ke beranda</Link>
        </div>
      </>
    );
  }
  return (
    <Form
      onSubmit={async (data) => {
        const found = tokenIn(text(data, "link"));
        window.location.hash = `undangan=${encodeURIComponent(found ?? text(data, "link"))}`;
      }}
    >
      {() => (
        <>
          {error && <Notice tone="danger">{error.message}</Notice>}
          <TextField label="Tautan undangan" name="link" required autoComplete="off" spellCheck={false} hint="Salin dari email atau pesan yang dikirim sekolah." />
          <button className="btn btn-primary">Buka undangan</button>
        </>
      )}
    </Form>
  );
}
