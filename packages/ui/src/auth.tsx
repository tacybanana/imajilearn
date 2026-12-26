"use client";

import { api, call } from "@imajilearn/api-client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useAccount } from "./account";
import { Confirm, Dialog, Dismiss, Form, PasswordField, SelectField, TextField, text } from "./controls";
import { useAction, useLoad } from "./hooks";
import { useI18n } from "./i18n";
import { loginPath, safeReturn } from "./return-path";
import { ErrorNotice, Notice, Ready } from "./states";

export type Surface = "guru" | "school" | "pwa";

/** basePath is only needed for full page loads, because the router already adds it. */
type AuthProps = { surface: Surface; basePath?: string };

const googleErrors: Record<string, string> = {
  dibatalkan: "google.cancelled",
  "terlalu-sering": "google.rate",
  "google-dipakai": "google.conflict",
};

function GoogleNotice() {
  const { t } = useI18n();
  const reason = useSearchParams().get("galat");
  return reason && <Notice tone="danger">{t(googleErrors[reason] ?? "google.failed")}</Notice>;
}

const useReturnTo = () => safeReturn(useSearchParams().get("lanjut"));
const withReturn = (path: string, returnTo: string) => `${path}?lanjut=${encodeURIComponent(returnTo)}`;

/** Wording that only the School sign-in uses. */
const schoolText = {
  signIn: "Masuk ke ImajiLearn Sekolah",
  create: "Buat akun ImajiLearn",
  google: "Masuk dengan Google",
  remember: "Ingat email saya di perangkat ini supaya tidak perlu mengetiknya lagi saat masuk berikutnya.",
};

/** Artwork and wording follow https://developers.google.com/identity/branding-guidelines */
function GoogleLabel({ children }: { children: ReactNode }) {
  return (
    <>
      <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden focusable="false">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      <span>{children}</span>
    </>
  );
}

function GoogleButton({ surface, basePath = "", returnTo }: AuthProps & { returnTo: string }) {
  const { t } = useI18n();
  return (
    <a className="google-action" href={`${basePath}/api/v1/auth/google/start?${new URLSearchParams({ surface, returnTo })}`}>
      <GoogleLabel>{surface === "school" ? schoolText.google : t("googleContinue")}</GoogleLabel>
    </a>
  );
}

const emailKey = "imajilearn_email";

/** Keeps the address on this device only while the box stays ticked. Sign-in works without storage. */
function storeEmail(email: string) {
  try {
    if (email) localStorage.setItem(emailKey, email);
    else localStorage.removeItem(emailKey);
  } catch {
    // The address is simply not remembered.
  }
}

function readEmail() {
  try {
    return localStorage.getItem(emailKey) ?? "";
  } catch {
    return "";
  }
}

const never = () => () => {};

/** `beside` sits next to the Google button, `tabs` below the title and `below` at the end of the card. */
type EntryProps = AuthProps & { beside?: ReactNode; tabs?: ReactNode; below?: ReactNode };

function GoogleOptions({ beside, ...props }: AuthProps & { beside?: ReactNode; returnTo: string }) {
  const { t } = useI18n();
  return (
    <>
      <GoogleNotice />
      <div className="auth-options">
        <GoogleButton {...props} />
        {beside}
      </div>
      <p className="divider">{props.surface === "school" ? "atau" : t("auth.orEmail")}</p>
    </>
  );
}

export function LoginScreen(props: EntryProps) {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const returnTo = useReturnTo();
  const school = props.surface === "school";
  const saved = useSyncExternalStore(never, school ? readEmail : () => "", () => "");
  const register = withReturn("/daftar", returnTo);
  return (
    <>
      <h1>{school ? schoolText.signIn : t("auth.signIn")}</h1>
      {props.tabs}
      <GoogleOptions surface={props.surface} basePath={props.basePath} beside={props.beside} returnTo={returnTo} />
      <Form
        // The saved address is only known in the browser, so the form starts over once it arrives.
        key={saved}
        onSubmit={async (data) => {
          const body = { email: text(data, "email"), password: String(data.get("password")), returnTo };
          const result = await call(api.POST("/api/v1/auth/login", { body }));
          if (school) storeEmail(data.get("remember") ? body.email : "");
          router.replace(safeReturn(result.returnTo));
        }}
      >
        {({ busy, error, field }) => (
          <>
            <TextField
              label={t("email")}
              name="email"
              type="email"
              autoComplete="username"
              required
              placeholder={school ? "nama@email.com" : undefined}
              defaultValue={params.get("email") ?? saved}
              error={field("email")}
            />
            <PasswordField
              label={t("password")}
              name="password"
              autoComplete="current-password"
              required
              placeholder={school ? "Masukkan kata sandi" : undefined}
              error={field("password")}
            />
            {school && (
              <label className="check">
                <input type="checkbox" name="remember" defaultChecked={saved !== ""} />
                {schoolText.remember}
              </label>
            )}
            {error?.code === "EMAIL_UNVERIFIED" && (
              <Link className="link" href={withReturn("/daftar/cek-email", returnTo)}>
                {t("auth.resendLink")}
              </Link>
            )}
            <button className="btn btn-primary btn-block" disabled={busy}>
              {t(busy ? "processing" : "login")}
            </button>
          </>
        )}
      </Form>
      {school ? (
        <Link className="btn btn-block" href={register}>
          Buat akun dengan email
        </Link>
      ) : (
        <p className="auth-switch">
          {t("auth.noAccount")}
          <Link href={register}>{t("register")}</Link>
        </p>
      )}
      <p className="auth-switch">
        <Link href="/lupa-sandi">{t("auth.forgot")}</Link>
      </p>
    </>
  );
}

export function RegisterScreen(props: EntryProps) {
  const { t } = useI18n();
  const router = useRouter();
  const returnTo = useReturnTo();
  const school = props.surface === "school";
  return (
    <>
      <h1>{school ? schoolText.create : t("auth.createTeacher")}</h1>
      <GoogleOptions surface={props.surface} basePath={props.basePath} beside={props.beside} returnTo={returnTo} />
      <Form
        onSubmit={async (data) => {
          const body = { name: text(data, "name"), email: text(data, "email"), password: String(data.get("password")), returnTo };
          await call(api.POST("/api/v1/auth/register", { body }));
          router.push(`/daftar/cek-email?email=${encodeURIComponent(body.email)}&lanjut=${encodeURIComponent(returnTo)}`);
        }}
      >
        {({ busy, field }) => (
          <>
            <TextField label={school ? "Nama lengkap" : t("name")} name="name" autoComplete="name" required maxLength={100} error={field("name")} />
            <TextField label={t("email")} name="email" type="email" autoComplete="username" required placeholder={school ? "nama@email.com" : undefined} error={field("email")} />
            <PasswordField
              label={t("password")}
              name="password"
              autoComplete="new-password"
              required
              placeholder={school ? "Masukkan kata sandi" : undefined}
              error={field("password")}
            />
            <button className="btn btn-primary btn-block" disabled={busy}>
              {t(busy ? "processing" : "auth.create")}
            </button>
          </>
        )}
      </Form>
      {school ? (
        <Link className="btn btn-block" href={loginPath(returnTo)}>
          Sudah punya akun? Masuk
        </Link>
      ) : (
        <p className="auth-switch">
          {t("auth.hasAccount")}
          <Link href={loginPath(returnTo)}>{t("login")}</Link>
        </p>
      )}
      {props.below}
    </>
  );
}

/** Centred card for the short steps around sign-in and payment. */
export function CardPage({ children }: { children: ReactNode }) {
  return (
    <main className="card-page">
      <section>{children}</section>
    </main>
  );
}

export function CheckEmailScreen() {
  const email = useSearchParams().get("email");
  const returnTo = useReturnTo();
  const { run, busy, error } = useAction();
  const [sent, setSent] = useState(false);
  return (
    <>
      <h1>Verifikasi email</h1>
      <p>Buka tautan yang dikirim ke {email ? <strong>{email}</strong> : "email akunmu"}. Tautan berlaku satu jam.</p>
      {sent && <p role="status">Email verifikasi dikirim. Periksa kotak masuk atau spam.</p>}
      <ErrorNotice error={error} />
      <div className="actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={() => {
            setSent(false);
            void run(() => call(api.POST("/api/v1/auth/verification/resend"))).then(setSent);
          }}
        >
          {busy ? "Memproses…" : "Kirim ulang email"}
        </button>
        <Link href={loginPath(returnTo)}>Masuk</Link>
        <Link href={withReturn("/daftar", returnTo)}>Ganti email</Link>
      </div>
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
  const expired = token === "" || error?.code === "LINK_EXPIRED";
  const activate = async (password?: string) => {
    const result = await call(api.POST("/api/v1/auth/verification", { body: { token: token ?? "", password } }));
    router.replace(safeReturn(result.returnTo));
  };
  // Another browser cannot tell who registered, so the person has to know the password chosen back then.
  if (error?.code === "REGISTRATION_PASSWORD_REQUIRED") {
    return (
      <>
        <h1>Verifikasi email</h1>
        <p>Masukkan kata sandi yang kamu buat saat mendaftar. Bila bukan kamu yang mendaftar, tutup halaman ini.</p>
        <Form onSubmit={(data) => activate(String(data.get("password")))}>
          {({ busy, field }) => (
            <>
              <PasswordField label="Kata sandi" name="password" autoComplete="current-password" required error={field("password")} />
              <div className="actions">
                <button className="btn btn-primary" disabled={busy}>
                  {busy ? "Memproses…" : "Konfirmasi email"}
                </button>
                <Link href="/daftar">Daftar ulang</Link>
              </div>
            </>
          )}
        </Form>
      </>
    );
  }
  return (
    <>
      <h1>Verifikasi email</h1>
      {expired ? <p role="alert">Tautan sudah dipakai atau kedaluwarsa. Bila akunmu sudah aktif, langsung masuk.</p> : <ErrorNotice error={error} />}
      <div className="actions">
        {expired ? (
          <Link className="btn btn-primary" href="/daftar/cek-email">
            Minta tautan baru
          </Link>
        ) : (
          error?.code !== "ACCOUNT_EXISTS" && (
            <button type="button" className="btn btn-primary" disabled={busy || token === undefined} onClick={() => run(() => activate())}>
              {busy ? "Memproses…" : "Konfirmasi email"}
            </button>
          )
        )}
        <Link href="/masuk">Masuk</Link>
      </div>
    </>
  );
}

export function ForgotScreen() {
  const [sentTo, setSentTo] = useState<string>();
  if (sentTo) {
    return (
      <>
        <h1>Cek emailmu</h1>
        <p>
          Bila <strong>{sentTo}</strong> punya akun, tautan untuk membuat kata sandi baru sudah dikirim. Tautan berlaku satu jam.
        </p>
        <div className="actions">
          <button type="button" className="btn btn-primary" onClick={() => setSentTo(undefined)}>
            Pakai email lain
          </button>
          <Link href="/masuk">Masuk</Link>
        </div>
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
            <div className="actions">
              <button className="btn btn-primary" disabled={busy}>
                {busy ? "Memproses…" : "Kirim tautan"}
              </button>
              <Link href="/masuk">Kembali ke halaman masuk</Link>
            </div>
          </>
        )}
      </Form>
    </>
  );
}

export function ResetScreen() {
  const router = useRouter();
  const token = useFragment("token");
  return (
    <>
      <h1>Buat kata sandi baru</h1>
      <p>Perangkat lain akan keluar.</p>
      <Form
        onSubmit={async (data) => {
          const body = { token: token || "tidak-ada-token-di-tautan", password: String(data.get("password")) };
          await call(api.POST("/api/v1/auth/password/reset", { body }));
          router.replace("/beranda");
        }}
      >
        {({ busy, error, field }) => (
          <>
            <PasswordField label="Kata sandi baru" name="password" autoComplete="new-password" required error={field("password")} />
            <div className="actions">
              <button className="btn btn-primary" disabled={busy}>
                {busy ? "Memproses…" : "Simpan dan masuk"}
              </button>
              {error?.code === "LINK_EXPIRED" && <Link href="/lupa-sandi">Minta tautan baru</Link>}
            </div>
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
      <h1>Hubungkan akun Google</h1>
      <Ready state={state}>
        {(link) => (
          <>
            <p>
              <strong>{link.email}</strong> sudah punya akun ImajiLearn.{" "}
              {link.hasPassword ? "Masukkan kata sandinya untuk menghubungkan Google." : "Akun itu terhubung dengan akun Google lain."}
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
                    <button className="btn btn-primary" disabled={busy}>
                      {busy ? "Memproses…" : "Hubungkan dan masuk"}
                    </button>
                  </>
                )}
              </Form>
            )}
          </>
        )}
      </Ready>
      <div className="actions">
        <Link href="/masuk">Pakai akun lain</Link>
        <Link href="/lupa-sandi">Lupa kata sandi</Link>
      </div>
    </>
  );
}

const zones = [
  ["Asia/Jakarta", "WIB"],
  ["Asia/Makassar", "WITA"],
  ["Asia/Jayapura", "WIT"],
] as const;

type SavedProps = { onSaved: (message: string) => void };

/** School and grade only matter to teachers, so the School app leaves them out and keeps the stored values. */
export function ProfileForm({ teaching, onSaved }: SavedProps & { teaching?: boolean }) {
  const { t } = useI18n();
  const { me, reload } = useAccount();
  return (
    <Form
      onSubmit={async (data) => {
        const body = {
          name: text(data, "name"),
          timezone: text(data, "timezone") as (typeof zones)[number][0],
          school: teaching ? text(data, "school") : me.school,
          grade: teaching ? Number(data.get("grade")) : me.grade,
        };
        await call(api.PATCH("/api/v1/me", { body }));
        reload();
        onSaved(t("account.profileSaved"));
      }}
    >
      {({ busy, field }) => (
        <>
          <TextField label={t("name")} name="name" autoComplete="name" required maxLength={100} defaultValue={me.name} error={field("name")} />
          <TextField label={t("email")} type="email" value={me.email} readOnly />
          {teaching && (
            <>
              <TextField label={t("account.school")} name="school" autoComplete="organization" maxLength={100} defaultValue={me.school} error={field("school")} />
              <SelectField label={t("account.teachingGrade")} name="grade" defaultValue={me.grade}>
                <option value={0}>{t("account.chooseGrade")}</option>
                {[1, 2, 3, 4, 5, 6].map((grade) => (
                  <option key={grade} value={grade}>
                    {t("account.grade", { grade })}
                  </option>
                ))}
              </SelectField>
            </>
          )}
          <SelectField label={t("account.timezone")} name="timezone" defaultValue={me.timezone}>
            {zones.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
          <button className="btn btn-primary" disabled={busy}>
            {t(busy ? "saving" : "saveChanges")}
          </button>
        </>
      )}
    </Form>
  );
}

export function PasswordForm({ onSaved }: SavedProps) {
  const { t } = useI18n();
  const { me } = useAccount();
  const [mismatch, setMismatch] = useState(false);
  const [round, setRound] = useState(0);
  if (!me.hasPassword) return <SetPassword email={me.email} />;
  return (
    <Form
      key={round}
      onSubmit={async (data) => {
        const body = { currentPassword: String(data.get("current")), newPassword: String(data.get("next")) };
        setMismatch(body.newPassword !== data.get("repeat"));
        if (body.newPassword !== data.get("repeat")) return;
        await call(api.POST("/api/v1/me/password", { body }));
        setRound(round + 1);
        onSaved(t("account.otherDevices"));
      }}
    >
      {({ busy, field }) => (
        <>
          <PasswordField label={t("account.currentPassword")} name="current" autoComplete="current-password" required error={field("currentPassword")} />
          <PasswordField label={t("account.newPassword")} name="next" autoComplete="new-password" required error={field("newPassword")} />
          <PasswordField label={t("account.repeatPassword")} name="repeat" autoComplete="off" required error={mismatch ? t("account.passwordMismatch") : undefined} />
          <button className="btn btn-primary" disabled={busy}>
            {t(busy ? "processing" : "account.changePassword")}
          </button>
        </>
      )}
    </Form>
  );
}

function SetPassword({ email }: { email: string }) {
  const { t } = useI18n();
  const { run, busy, error } = useAction();
  const [sent, setSent] = useState(false);
  if (sent) return <Notice tone="success">{t("account.setPasswordSent", { email })}</Notice>;
  return (
    <>
      <p>{t("account.noPassword")}</p>
      <ErrorNotice error={error} />
      <button type="button" className="btn" disabled={busy} onClick={() => run(() => call(api.POST("/api/v1/auth/password/forgot", { body: { email } }))).then(setSent)}>
        {t("account.setPassword")}
      </button>
    </>
  );
}

/** A connected Google account opens this account from then on, so the owner proves the password first. */
function ConnectGoogle({ surface, onClose }: { surface: Surface; onClose: () => void }) {
  const { t } = useI18n();
  const returnTo = usePathname();
  return (
    <Dialog title={t("account.linkGoogle")} onClose={onClose}>
      <Form
        onSubmit={async (data) => {
          const { location } = await call(api.POST("/api/v1/me/google", { body: { currentPassword: String(data.get("current")), surface, returnTo } }));
          window.location.assign(location);
        }}
      >
        {({ busy, field }) => (
          <>
            <PasswordField label={t("account.currentPassword")} name="current" autoComplete="current-password" required error={field("currentPassword")} />
            <footer>
              <Dismiss disabled={busy} />
              <button className="btn btn-primary" disabled={busy}>
                {t(busy ? "processing" : "googleContinue")}
              </button>
            </footer>
          </>
        )}
      </Form>
    </Dialog>
  );
}

export function GoogleLink({ surface }: { surface: Surface }) {
  const { t } = useI18n();
  const { me, reload } = useAccount();
  const [unlinking, setUnlinking] = useState(false);
  const [connecting, setConnecting] = useState(false);
  return (
    <section className="account-google">
      <h2>{t(me.googleLinked ? "account.googleLinked" : "account.linkGoogle")}</h2>
      <GoogleNotice />
      {me.googleLinked ? (
        <button type="button" className="btn" onClick={() => setUnlinking(true)}>
          {t("account.unlinkGoogle")}
        </button>
      ) : (
        <button type="button" className="google-action" onClick={() => setConnecting(true)}>
          <GoogleLabel>{t("account.linkGoogle")}</GoogleLabel>
        </button>
      )}
      {connecting && <ConnectGoogle surface={surface} onClose={() => setConnecting(false)} />}
      {unlinking && (
        <Confirm
          title={t("account.unlinkGoogle")}
          body={t("account.unlinkBody")}
          action={t("account.unlinkGoogle")}
          onClose={() => setUnlinking(false)}
          onConfirm={async () => {
            await call(api.DELETE("/api/v1/me/google"));
            reload();
          }}
        />
      )}
    </section>
  );
}
