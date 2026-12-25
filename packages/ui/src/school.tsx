"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { BuildingsIcon, CheckIcon, EyeSlashIcon, UserSwitchIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RequireAccount, signOut, useAccount } from "./account";
import { useFragment } from "./auth";
import { Form } from "./controls";
import { longDate } from "./format";
import { useAction, useLoad } from "./hooks";
import { loginPath } from "./return-path";
import { Loading, Notice } from "./states";

export type Role = Schemas["School"]["role"];

export const roleLabel: Record<Role, string> = { ADMIN: "Admin", OPERATOR: "Operator", TEACHER: "Guru" };

/** Policy version 2.0. Changing what a school can read needs a new version in the API as well. */
export function DataPolicy() {
  return (
    <div className="policy">
      <h3>Yang dapat dilihat sekolah</h3>
      <ul>
        <li>
          <CheckIcon size={18} aria-hidden /> Nama, email, dan peranmu
        </li>
        <li>
          <CheckIcon size={18} aria-hidden /> Jadwal, presensi, nilai, dan jurnal pada Kelas Resmi
        </li>
        <li>
          <CheckIcon size={18} aria-hidden /> Salinan ringkasan yang kamu ajukan sendiri
        </li>
      </ul>
      <h3>Yang tetap milikmu</h3>
      <ul>
        <li>
          <EyeSlashIcon size={18} aria-hidden /> Kelas pribadi dan data siswanya
        </li>
        <li>
          <EyeSlashIcon size={18} aria-hidden /> Modul ajar, media, LKPD, dan ujian di Studio
        </li>
      </ul>
    </div>
  );
}

export function ConsentCheck({ children = "Saya setuju dengan kebijakan data ini" }: { children?: string }) {
  return (
    <label className="check">
      <input type="checkbox" name="consent" required />
      {children}
    </label>
  );
}

export function JoinScreen() {
  return (
    <RequireAccount>
      <Join />
    </RequireAccount>
  );
}

function Join() {
  const router = useRouter();
  const { me } = useAccount();
  const token = useFragment("undangan");
  const { run, busy } = useAction();
  const { data: offer, error } = useLoad(token ? `offer:${token}` : null, () => call(api.POST("/api/v1/invitations/preview", { body: { token: token! } })));
  if (token === undefined || (token && !offer && !error)) return <Loading label="Membuka undangan" />;
  if (!offer) {
    const switchAccount = () => run(signOut).then((ok) => ok && router.replace(loginPath(`/gabung#undangan=${token}`)));
    return (
      <>
        <BuildingsIcon size={40} aria-hidden />
        <h1>Undangan sekolah</h1>
        <Notice tone="warning">{error?.message ?? "Tautan ini tidak memuat undangan. Buka lagi tautan lengkap dari sekolah."}</Notice>
        {error?.code === "INVITATION_EMAIL_MISMATCH" ? (
          <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={switchAccount}>
            <UserSwitchIcon size={20} aria-hidden /> Ganti akun
          </button>
        ) : (
          <Link className="btn btn-block" href="/beranda">
            Buka Beranda
          </Link>
        )}
      </>
    );
  }
  return (
    <>
      <BuildingsIcon size={40} aria-hidden />
      <h1>Gabung dengan {offer.schoolName}</h1>
      <p>
        {me.email} diundang sebagai <strong>{roleLabel[offer.role]}</strong>. Berlaku sampai {longDate(offer.expiresAt)}.
      </p>
      <DataPolicy />
      <Form
        onSubmit={async () => {
          await call(api.POST("/api/v1/invitations/claim", { body: { token: token!, consentVersion: offer.consentVersion } }));
          router.replace("/beranda");
        }}
      >
        {({ busy: joining }) => (
          <>
            <ConsentCheck />
            <button className="btn btn-primary btn-block" disabled={joining}>
              Setuju dan gabung
            </button>
          </>
        )}
      </Form>
    </>
  );
}
