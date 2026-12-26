"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { ErrorNotice, Failure, Loading, Ready, longDate, rupiah, text, useAction, useLoad } from "@imajilearn/ui";
import { ClipboardTextIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Console } from "../../console";
import { NpsnProofs } from "./npsn-proofs";

type Overview = Schemas["PlatformOverview"];
type School = Schemas["PlatformSchool"];
type Event = Schemas["PlatformEvent"];

const largest = 1_000_000;
const count = (value: number) => value.toLocaleString("id-ID");

/** An empty field means the default, and zero closes the quota. */
const limit = (data: FormData, name: string) => {
  const value = text(data, name);
  return value === "" ? null : Number(value);
};

const phases: Record<School["phase"], string> = { unpaid: "Belum berlangganan", active: "Paket aktif", grace: "Masa unduh", ended: "Paket berakhir" };

type SettingsFormProps = { fields: ReactNode; action: string; done: string; onSave: (data: FormData) => Promise<unknown>; onReload: () => void };

function SettingsForm({ fields, action, done, onSave, onReload }: SettingsFormProps) {
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(() => onSave(data)).then(setSaved);
  };
  return (
    <form className="stack" onSubmit={submit} onChange={() => setSaved(false)}>
      {fields}
      <div className="row">
        <button className="console-btn" disabled={busy}>
          {busy ? "Menyimpan…" : action}
        </button>
        {error?.status === 409 && (
          <button className="console-btn" type="button" onClick={onReload}>
            Muat ulang
          </button>
        )}
      </div>
      <ErrorNotice error={error} />
      {saved && !error && <p role="status">{done}</p>}
    </form>
  );
}

function NumberField({ label, name, value, placeholder, step }: { label: string; name: string; value: number | null; placeholder?: string; step?: string }) {
  return (
    <label className="console-field">
      {label}
      <input className="input" name={name} type="number" min={0} max={largest} step={step} defaultValue={value ?? ""} placeholder={placeholder} />
    </label>
  );
}

const planText = ({ active, grace, ended, unpaid }: Schemas["PlanCounts"]) =>
  `${count(active)} aktif, ${count(grace)} masa unduh, ${count(ended)} berakhir, ${count(unpaid)} belum dibayar`;

function Income({ data }: { data: Overview }) {
  return (
    <section className="card stack" aria-labelledby="income">
      <h2 id="income">Pembayaran terverifikasi bulan ini</h2>
      <p>
        <strong>{rupiah(data.income)}</strong> · {count(data.payments)} pembayaran
      </p>
      <dl className="console-facts">
        <div>
          <dt>Paket Sekolah</dt>
          <dd>{planText(data.schoolPlans)}</dd>
        </div>
        <div>
          <dt>Paket Guru</dt>
          <dd>{planText(data.teacherPlans)}</dd>
        </div>
      </dl>
    </section>
  );
}

const balanceText = ({ status, credits }: Schemas["ProviderBalance"]) =>
  status === "ready" ? `${count(credits ?? 0)} kredit tersisa` : status === "unconfigured" ? "Kunci Kie.ai belum disetel." : "Saldo belum dapat diambil.";

function Usage({ data, reload }: { data: Overview; reload: () => void }) {
  const query = useAction();
  const [balance, setBalance] = useState<Schemas["ProviderBalance"]>();
  const { settings, defaults, usage } = data;
  const save = (form: FormData) =>
    call(api.PUT("/api/v1/platform/settings", { body: { kieIdrPerCredit: limit(form, "rate"), aiTeacherLimit: limit(form, "teacher"), version: settings.version } })).then(reload);
  return (
    <section className="card stack" aria-labelledby="usage">
      <h2 id="usage">Pemakaian dan biaya AI bulan ini</h2>
      <div className="row">
        <button type="button" className="console-btn" disabled={query.busy} onClick={() => query.run(async () => setBalance(await call(api.GET("/api/v1/platform/ai-balance"))))}>
          {query.busy ? "Memeriksa…" : "Cek saldo Kie.ai"}
        </button>
        {balance && <span role="status">{balanceText(balance)}</span>}
      </div>
      <ErrorNotice error={query.error} />
      <SettingsForm
        key={settings.version}
        action="Simpan pengaturan AI"
        done="Pengaturan AI tersimpan."
        onSave={save}
        onReload={reload}
        fields={
          <>
            <NumberField label="Estimasi Rupiah per kredit Kie.ai" name="rate" step="0.0001" value={settings.kieIdrPerCredit} />
            <NumberField label="Panggilan AI per Guru mandiri per hari" name="teacher" value={settings.aiTeacherLimit} placeholder={String(defaults.teacher)} />
          </>
        }
      />
      {usage.length === 0 ? (
        <p className="console-muted">Belum ada pemakaian yang tercatat bulan ini.</p>
      ) : (
        <div className="console-table" role="region" aria-label="Pemakaian per penyedia" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {["Penyedia", "Panggilan", "Token tercatat", "Kredit tercatat", "Estimasi biaya"].map((name) => (
                  <th key={name} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {usage.map((row) => (
                <tr key={row.provider}>
                  <th scope="row">{row.provider}</th>
                  <td>{count(row.requests)}</td>
                  <td>{row.tokens === null ? "—" : count(row.tokens)}</td>
                  <td>{row.credits === null ? "—" : `${count(row.credits)} (${count(row.creditsReported)}/${count(row.requests)} panggilan)`}</td>
                  <td>{row.estimatedIdr === null ? "—" : rupiah(row.estimatedIdr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="console-muted">Belanja terverifikasi belum tersedia karena tagihan penyedia belum tersambung. Estimasi biaya bukan tagihan.</p>
    </section>
  );
}

function VerifiedNpsn({ school, reload }: { school: School; reload: () => void }) {
  const { busy, error, run } = useAction();
  const revoke = () => call(api.DELETE("/api/v1/platform/schools/{id}/npsn-verification", { params: { path: { id: school.id } } })).then(reload);
  return (
    <>
      <div className="row">
        <span>NPSN {school.npsn} terverifikasi</span>
        <button type="button" className="console-btn" disabled={busy} onClick={() => confirm(`Cabut verifikasi NPSN ${school.name}?`) && void run(revoke)}>
          Cabut verifikasi
        </button>
      </div>
      <ErrorNotice error={error} />
    </>
  );
}

function SchoolLimits({ school, defaults, reload }: { school: School; defaults: Overview["defaults"]; reload: () => void }) {
  const { limits } = school;
  const save = (form: FormData) =>
    call(
      api.PUT("/api/v1/platform/schools/{id}/limits", {
        params: { path: { id: school.id } },
        body: { seats: limit(form, "seats"), aiSchool: limit(form, "aiSchool"), aiMember: limit(form, "aiMember"), version: limits.version },
      }),
    ).then(reload);
  return (
    <details>
      <summary>
        {school.name} · {count(school.members)} anggota aktif · {count(limits.usedToday)} panggilan hari ini
      </summary>
      <p className="console-muted">
        {phases[school.phase]}
        {school.activeUntil && ` · Masa aktif sampai ${longDate(school.activeUntil)}`} · Bawaan {defaults.seats} akun staf
      </p>
      {school.npsn && <VerifiedNpsn school={school} reload={reload} />}
      <SettingsForm
        key={limits.version}
        action="Simpan batas"
        done="Batas tersimpan."
        onSave={save}
        onReload={reload}
        fields={
          <>
            <NumberField label="Akun sekolah" name="seats" value={limits.seats} placeholder={String(defaults.seats)} />
            <NumberField label="Panggilan AI per sekolah per hari" name="aiSchool" value={limits.aiSchool} placeholder={String(defaults.school)} />
            <NumberField label="Panggilan AI per akun per hari" name="aiMember" value={limits.aiMember} placeholder={String(defaults.member)} />
          </>
        }
      />
    </details>
  );
}

function Schools({ defaults, onChanged }: { defaults: Overview["defaults"]; onChanged: () => void }) {
  const [after, setAfter] = useState("");
  const state = useLoad(`schools ${after}`, () => call(api.GET("/api/v1/platform/schools", { params: { query: after ? { after } : {} } })));
  const reload = () => {
    state.reload();
    onChanged();
  };
  return (
    <section className="card stack" aria-labelledby="schools">
      <h2 id="schools">Batas per sekolah</h2>
      <p className="console-muted">Kosongkan untuk memakai bawaan. Angka 0 menutup kuota. Kuota AI direset pukul 00.00 WIB.</p>
      <Ready state={state}>
        {({ items, next }) => (
          <>
            {items.length === 0 && <p>Belum ada sekolah.</p>}
            {items.map((school) => (
              <SchoolLimits key={school.id} school={school} defaults={defaults} reload={reload} />
            ))}
            <div className="row">
              {after && (
                <button type="button" className="console-btn" onClick={() => setAfter("")}>
                  Awal
                </button>
              )}
              {next && (
                <button type="button" className="console-btn" onClick={() => setAfter(next)}>
                  Berikutnya
                </button>
              )}
            </div>
          </>
        )}
      </Ready>
    </section>
  );
}

const actions: Record<Event["action"], string> = {
  "settings.updated": "Pengaturan AI diubah",
  "limits.updated": "Batas sekolah diubah",
  "npsn.approved": "Bukti NPSN disetujui",
  "npsn.rejected": "Bukti NPSN ditolak",
  "npsn.revoked": "Verifikasi NPSN dicabut",
};
const fieldNames: Record<string, string> = {
  aiTeacherLimit: "AI Guru mandiri",
  kieIdrPerCredit: "Rupiah per kredit",
  seats: "Akun sekolah",
  aiSchool: "AI per sekolah",
  aiMember: "AI per akun",
};
const shown = (value: unknown) => (typeof value === "number" ? count(value) : "bawaan");
const moment = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

function Audit({ events }: { events: Event[] }) {
  return (
    <section className="console-card" aria-labelledby="audit">
      <h2 id="audit">
        <ClipboardTextIcon size={18} aria-hidden /> Log audit terbaru
      </h2>
      {events.length === 0 ? (
        <p className="console-empty">Belum ada aktivitas</p>
      ) : (
        <ol>
          {events.map((event) => (
            <li key={event.id}>
              <time dateTime={event.at}>{moment.format(new Date(event.at))} WIB</time>
              <div>
                <strong>{actions[event.action]}</strong>
                <span className="console-muted">{[event.school, `oleh ${event.actor}`].filter(Boolean).join(", ")}</span>
              </div>
              <ul className="console-diff">
                {Object.entries(event.after)
                  .filter(([key, value]) => value !== event.before[key])
                  .map(([key, value]) => (
                    <li key={key}>
                      <span>{fieldNames[key] ?? key}</span> <del>{shown(event.before[key])}</del> <ins>{shown(value)}</ins>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function Operations() {
  const state = useLoad("platform", () => call(api.GET("/api/v1/platform")));
  // An account without this role learns nothing about the page, not even its frame.
  if (state.error?.status === 404)
    return (
      <main className="card-page">
        <section>
          <h1>Halaman tidak ditemukan</h1>
          <p>Periksa kembali alamatnya.</p>
          <Link className="btn btn-primary" href="/beranda">
            Kembali ke ringkasan
          </Link>
        </section>
      </main>
    );
  if (!state.data) return <main className="console-wait">{state.error ? <Failure error={state.error} retry={state.reload} /> : <Loading label="Memuat data operasional…" />}</main>;
  const { data, reload } = state;
  return (
    <Console title="Operasional" subtitle="Kuota sekolah, pemakaian AI, dan pembayaran tercatat" guruUrl={data.guruUrl}>
      <ErrorNotice error={state.error} />
      <Income data={data} />
      <Usage data={data} reload={reload} />
      <NpsnProofs onChanged={reload} />
      <Schools key={data.events.find((event) => event.action.startsWith("npsn."))?.id} defaults={data.defaults} onChanged={reload} />
      <Audit events={data.events} />
    </Console>
  );
}
