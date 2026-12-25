"use client";

import { api, call } from "@imajilearn/api-client";
import { EnvelopeSimpleIcon, GoogleLogoIcon, LinkIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useSyncExternalStore, type ReactNode } from "react";
import { useAccount } from "./account";
import { Confirm, Form, PasswordField, SelectField, TextField, text } from "./controls";
import { useAction, useLoad } from "./hooks";
import { loginPath, safeReturn } from "./return-path";
import { Notice, Ready } from "./states";

export type Surface = "guru" | "school" | "pwa";

/** basePath is only needed for full page loads, because the router already adds it. */
type AuthProps = { surface: Surface; basePath?: string };

const googleErrors: Record<string, string> = {
  dibatalkan: "Masuk dengan Google dibatalkan.",
  "terlalu-sering": "Terlalu banyak percobaan. Tunggu 15 menit.",
  "google-dipakai": "Akun Google itu sudah terhubung dengan akun ImajiLearn lain.",
  google: "Google belum dapat memproses akun ini. Coba lagi atau pakai email.",
};

function useReturnTo() {
  return safeReturn(useSearchParams().get("lanjut"));
}

function GoogleButton({ surface, basePath = "", returnTo, connect }: AuthProps & { returnTo: string; connect?: boolean }) {
  const query = new URLSearchParams({ surface, returnTo, ...(connect && { connect: "true" }) });
  return (
    <a className={connect ? "btn" : "btn btn-block"} href={`${basePath}/api/v1/auth/google/start?${query}`}>
      <GoogleLogoIcon size={20} weight="bold" aria-hidden /> {connect ? "Hubungkan Google" : "Lanjutkan dengan Google"}
    </a>
  );
}

export function AuthFrame({ brand, aside, children }: { brand: ReactNode; aside: ReactNode; children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-main">
        <Link href="/" className="auth-brand" aria-label="Halaman depan">
          {brand}
        </Link>
        <main>
          <Suspense>{children}</Suspense>
        </main>
      </div>
      <aside>{aside}</aside>
    </div>
  );
}

export function LoginScreen(props: AuthProps) {
  const router = useRouter();
  const params = useSearchParams();
  const returnTo = useReturnTo();
  const reason = params.get("galat");
  return (
    <>
      <h1>Masuk</h1>
      {reason && <Notice tone="warning">{googleErrors[reason] ?? googleErrors.google}</Notice>}
      <GoogleButton {...props} returnTo={returnTo} />
      <p className="divider">atau</p>
      <Form
        onSubmit={async (data) => {
          const body = { email: text(data, "email"), password: String(data.get("password")), returnTo };
          const result = await call(api.POST("/api/v1/auth/login", { body }));
          router.replace(safeReturn(result.returnTo));
        }}
      >
        {({ busy, error, field }) => (
          <>
            <TextField label="Email" name="email" type="email" autoComplete="username" required defaultValue={params.get("email") ?? ""} error={field("email")} />
            <PasswordField label="Kata sandi" name="password" autoComplete="current-password" required error={field("password")} />
            {error?.code === "EMAIL_UNVERIFIED" && (
              <Link className="link" href={`/daftar/cek-email?lanjut=${encodeURIComponent(returnTo)}`}>
                Kirim ulang tautan verifikasi
              </Link>
            )}
            <button className="btn btn-primary btn-block" disabled={busy}>
              Masuk
            </button>
          </>
        )}
      </Form>
      <p className="auth-links">
        <Link className="link" href="/lupa-sandi">
          Lupa kata sandi
        </Link>
        <Link className="link" href={`/daftar?lanjut=${encodeURIComponent(returnTo)}`}>
          Buat akun
        </Link>
      </p>
    </>
  );
}

export function RegisterScreen(props: AuthProps) {
  const router = useRouter();
  const returnTo = useReturnTo();
  return (
    <>
      <h1>Buat akun</h1>
      <GoogleButton {...props} returnTo={returnTo} />
      <p className="divider">atau</p>
      <Form
        onSubmit={async (data) => {
          const body = { name: text(data, "name"), email: text(data, "email"), password: String(data.get("password")), returnTo };
          await call(api.POST("/api/v1/auth/register", { body }));
          router.push(`/daftar/cek-email?email=${encodeURIComponent(body.email)}&lanjut=${encodeURIComponent(returnTo)}`);
        }}
      >
        {({ busy, field }) => (
          <>
            <TextField label="Nama lengkap" name="name" autoComplete="name" required maxLength={100} error={field("name")} />
            <TextField label="Email" name="email" type="email" autoComplete="username" required error={field("email")} />
            <PasswordField label="Kata sandi" name="password" autoComplete="new-password" required minLength={8} maxLength={128} hint="Minimal 8 karakter" error={field("password")} />
            <button className="btn btn-primary btn-block" disabled={busy}>
              Buat akun
            </button>
          </>
        )}
      </Form>
      <p className="auth-links">
        <Link className="link" href={loginPath(returnTo)}>
          Sudah punya akun
        </Link>
      </p>
    </>
  );
}

export function CheckEmailScreen() {
  const params = useSearchParams();
  const returnTo = useReturnTo();
  const email = params.get("email");
  const { run, busy, error } = useAction();
  const [sent, setSent] = useState(false);
  return (
    <>
      <EnvelopeSimpleIcon size={40} aria-hidden />
      <h1>Cek email untuk verifikasi</h1>
      <p>
        Tautan verifikasi dikirim ke {email ? <strong>{email}</strong> : "email yang kamu daftarkan"}. Tautan berlaku satu jam. Periksa juga folder spam.
      </p>
      {sent && <Notice tone="success">Tautan baru terkirim. Tautan sebelumnya tidak berlaku lagi.</Notice>}
      {error && <Notice tone="danger">{error.message}</Notice>}
      <button
        type="button"
        className="btn btn-primary btn-block"
        disabled={busy}
        onClick={() => {
          setSent(false);
          void run(() => call(api.POST("/api/v1/auth/verification/resend"))).then(setSent);
        }}
      >
        Kirim ulang tautan
      </button>
      <p className="auth-links">
        <Link className="link" href={`/daftar?lanjut=${encodeURIComponent(returnTo)}`}>
          Ganti email
        </Link>
        <Link className="link" href={loginPath(returnTo)}>
          Masuk dengan akun lain
        </Link>
      </p>
    </>
  );
}

const subscribeToHash = (notify: () => void) => {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
};

/** Reads a value from the URL fragment, which browsers never send to a server. Undefined until the page is interactive. */
export function useFragment(name: string) {
  return useSyncExternalStore(
    subscribeToHash,
    () => new URLSearchParams(window.location.hash.slice(1)).get(name) ?? "",
    () => undefined,
  );
}

export function VerifyScreen() {
  const token = useFragment("token");
  // Opening a newer link in the same tab only changes the fragment, so the key drops the old error.
  return <Activation key={token} token={token} />;
}

/** Activation needs a click because mail scanners open links and would otherwise use up the token. */
function Activation({ token }: { token: string | undefined }) {
  const router = useRouter();
  const { run, busy, error } = useAction();
  const verify = () =>
    run(async () => {
      const result = await call(api.POST("/api/v1/auth/verification", { body: { token: token ?? "" } }));
      const returnTo = safeReturn(result.returnTo);
      router.replace(result.signedIn ? returnTo : `${loginPath(returnTo)}&email=${encodeURIComponent(result.email)}`);
    });
  if (token === "" || error?.code === "LINK_EXPIRED") {
    return (
      <>
        <h1>Tautan tidak berlaku</h1>
        <p>Tautan sudah dipakai atau kedaluwarsa. Bila akunmu sudah aktif, langsung masuk.</p>
        <Link className="btn btn-primary btn-block" href="/masuk">
          Masuk
        </Link>
        <p className="auth-links">
          <Link className="link" href="/daftar/cek-email">
            Minta tautan baru
          </Link>
        </p>
      </>
    );
  }
  return (
    <>
      <EnvelopeSimpleIcon size={40} aria-hidden />
      <h1>Aktifkan akun ImajiLearn</h1>
      {error?.code === "ACCOUNT_EXISTS" ? (
        <>
          <Notice>{error.message}</Notice>
          <Link className="btn btn-primary btn-block" href="/masuk">
            Masuk
          </Link>
        </>
      ) : (
        <>
          {error && <Notice tone="danger">{error.message}</Notice>}
          <button type="button" className="btn btn-primary btn-block" disabled={busy || token === undefined} onClick={verify}>
            Verifikasi email
          </button>
        </>
      )}
    </>
  );
}

export function ForgotScreen() {
  const [sentTo, setSentTo] = useState<string>();
  if (sentTo) {
    return (
      <>
        <EnvelopeSimpleIcon size={40} aria-hidden />
        <h1>Cek emailmu</h1>
        <p>
          Bila <strong>{sentTo}</strong> punya akun, tautan untuk membuat kata sandi baru sudah dikirim. Tautan berlaku satu jam.
        </p>
        <button type="button" className="btn btn-block" onClick={() => setSentTo(undefined)}>
          Pakai email lain
        </button>
      </>
    );
  }
  return (
    <>
      <h1>Atur ulang kata sandi</h1>
      <Form
        onSubmit={async (data) => {
          const email = text(data, "email");
          await call(api.POST("/api/v1/auth/password/forgot", { body: { email } }));
          setSentTo(email);
        }}
      >
        {({ busy, field }) => (
          <>
            <TextField label="Email" name="email" type="email" autoComplete="username" required error={field("email")} />
            <button className="btn btn-primary btn-block" disabled={busy}>
              Kirim tautan
            </button>
          </>
        )}
      </Form>
      <p className="auth-links">
        <Link className="link" href="/masuk">
          Kembali ke halaman masuk
        </Link>
      </p>
    </>
  );
}

export function ResetScreen() {
  const router = useRouter();
  const token = useFragment("token");
  return (
    <>
      <h1>Buat kata sandi baru</h1>
      <Form
        onSubmit={async (data) => {
          const body = { token: token || "tidak-ada-token-di-tautan", password: String(data.get("password")) };
          await call(api.POST("/api/v1/auth/password/reset", { body }));
          router.replace("/beranda");
        }}
      >
        {({ busy, error, field }) => (
          <>
            <PasswordField label="Kata sandi baru" name="password" autoComplete="new-password" required minLength={8} maxLength={128} hint="Minimal 8 karakter. Perangkat lain akan keluar." error={field("password")} />
            <button className="btn btn-primary btn-block" disabled={busy}>
              Simpan dan masuk
            </button>
            {error?.code === "LINK_EXPIRED" && (
              <Link className="link" href="/lupa-sandi">
                Minta tautan baru
              </Link>
            )}
          </>
        )}
      </Form>
    </>
  );
}

export function LinkGoogleScreen() {
  const router = useRouter();
  const state = useLoad("google-link", () => call(api.GET("/api/v1/auth/google/link")));
  return (
    <>
      <LinkIcon size={40} aria-hidden />
      <h1>Hubungkan akun Google</h1>
      <Ready state={state}>
        {(link) => (
          <>
            <p>
              <strong>{link.email}</strong> sudah punya akun ImajiLearn. {link.hasPassword ? "Masukkan kata sandinya untuk menghubungkan Google." : "Akun itu terhubung dengan akun Google lain."}
            </p>
            {link.hasPassword && (
              <Form
                onSubmit={async (data) => {
                  const result = await call(api.POST("/api/v1/auth/google/link", { body: { password: String(data.get("password")) } }));
                  router.replace(safeReturn(result.returnTo));
                }}
              >
                {({ busy, field }) => (
                  <>
                    <input type="hidden" name="username" autoComplete="username" value={link.email} readOnly />
                    <PasswordField label="Kata sandi ImajiLearn" name="password" autoComplete="current-password" required error={field("password")} />
                    <button className="btn btn-primary btn-block" disabled={busy}>
                      Hubungkan dan masuk
                    </button>
                  </>
                )}
              </Form>
            )}
          </>
        )}
      </Ready>
      <p className="auth-links">
        <Link className="link" href="/masuk">
          Pakai akun lain
        </Link>
        <Link className="link" href="/lupa-sandi">
          Lupa kata sandi
        </Link>
      </p>
    </>
  );
}

const zones = [
  ["Asia/Jakarta", "WIB"],
  ["Asia/Makassar", "WITA"],
  ["Asia/Jayapura", "WIT"],
] as const;

export function AccountScreen({ surface, basePath = "" }: AuthProps) {
  const { me, reload } = useAccount();
  const pathname = usePathname();
  const failure = useSearchParams().get("galat");
  const [saved, setSaved] = useState<string>();
  const [unlinking, setUnlinking] = useState(false);
  return (
    <div className="stack">
      {failure && <Notice tone="warning">{googleErrors[failure] ?? googleErrors.google}</Notice>}
      {saved && <Notice tone="success">{saved}</Notice>}
      <section className="card">
        <h2>Profil</h2>
        <Form
          onSubmit={async (data) => {
            setSaved(undefined);
            const timezone = text(data, "timezone") as (typeof zones)[number][0];
            await call(api.PATCH("/api/v1/me", { body: { name: text(data, "name"), timezone } }));
            reload();
            setSaved("Profil tersimpan.");
          }}
        >
          {({ busy, field }) => (
            <>
              <TextField label="Nama lengkap" name="name" autoComplete="name" required maxLength={100} defaultValue={me.name} error={field("name")} />
              <TextField label="Email" value={me.email} disabled readOnly />
              <SelectField label="Zona waktu" name="timezone" defaultValue={me.timezone}>
                {zones.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
              <button className="btn btn-primary" disabled={busy}>
                Simpan profil
              </button>
            </>
          )}
        </Form>
      </section>
      <section className="card">
        <h2>Kata sandi</h2>
        {me.hasPassword ? (
          <Form
            onSubmit={async (data) => {
              setSaved(undefined);
              const body = { currentPassword: String(data.get("current")), newPassword: String(data.get("next")) };
              await call(api.POST("/api/v1/me/password", { body }));
              setSaved("Kata sandi diganti. Perangkat lain sudah keluar.");
            }}
          >
            {({ busy, field }) => (
              <>
                <PasswordField label="Kata sandi saat ini" name="current" autoComplete="current-password" required error={field("currentPassword")} />
                <PasswordField label="Kata sandi baru" name="next" autoComplete="new-password" required minLength={8} maxLength={128} hint="Minimal 8 karakter" error={field("newPassword")} />
                <button className="btn btn-primary" disabled={busy}>
                  Ganti kata sandi
                </button>
              </>
            )}
          </Form>
        ) : (
          <SetPassword email={me.email} />
        )}
      </section>
      <section className="card row-between">
        <div>
          <h2>Google</h2>
          <p>{me.googleLinked ? "Terhubung" : "Belum terhubung"}</p>
        </div>
        {me.googleLinked ? (
          <button type="button" className="btn" onClick={() => setUnlinking(true)}>
            Lepas Google
          </button>
        ) : (
          <GoogleButton surface={surface} basePath={basePath} returnTo={pathname} connect />
        )}
      </section>
      {unlinking && (
        <Confirm
          title="Lepas akun Google"
          body="Setelah dilepas, masuk memakai email dan kata sandi."
          action="Lepas Google"
          onClose={() => setUnlinking(false)}
          onConfirm={async () => {
            await call(api.DELETE("/api/v1/me/google"));
            reload();
          }}
        />
      )}
    </div>
  );
}

function SetPassword({ email }: { email: string }) {
  const { run, busy, error } = useAction();
  const [sent, setSent] = useState(false);
  if (sent) return <Notice tone="success">Tautan untuk membuat kata sandi dikirim ke {email}.</Notice>;
  return (
    <>
      <p>Akun ini masuk lewat Google.</p>
      {error && <Notice tone="danger">{error.message}</Notice>}
      <button type="button" className="btn" disabled={busy} onClick={() => run(() => call(api.POST("/api/v1/auth/password/forgot", { body: { email } }))).then(setSent)}>
        Kirim tautan buat kata sandi
      </button>
    </>
  );
}
