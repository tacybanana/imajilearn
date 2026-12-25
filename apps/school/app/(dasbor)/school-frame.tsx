"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Failure, Form, Loading, useLoad } from "@imajilearn/ui";
import { useFragment } from "@imajilearn/ui/auth";
import { DataConsent } from "@imajilearn/ui/school";
import { FilePlusIcon, ShieldCheckIcon, UserPlusIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, use, type ReactNode } from "react";
import { Page, Shell } from "./shell";

type School = Schemas["School"];
type Session = { school?: School; reload: () => void };

const SessionContext = createContext<Session>({ reload: () => {} });
export const useSession = () => use(SessionContext);

/** For pages behind the gate below, where a school is certain. */
export function useSchool() {
  const { school, reload } = useSession();
  if (!school) throw new Error("useSchool must be used on a page that needs a school");
  return { school, reload };
}

/** Pages that stay open without an active plan. The API applies the same rule. */
const withoutPlan = ["/pengaturan", "/akun"];
const withoutSchool = ["/baru", "/gabung", "/akun"];

function Prompt({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="state">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function Onboarding() {
  return (
    <Page title="Ringkasan">
      <div className="grid">
        <section className="card stack">
          <h2 className="heading">
            <UserPlusIcon size={18} aria-hidden /> Gabung sekolah
          </h2>
          <p className="muted">Gunakan tautan undangan dari admin sekolah.</p>
          <div>
            <Link className="btn btn-primary" href="/gabung">
              Gunakan undangan
            </Link>
          </div>
        </section>
        <section className="card stack">
          <h2 className="heading">
            <FilePlusIcon size={18} aria-hidden /> Buat sekolah
          </h2>
          <p className="muted">Pendaftar menjadi admin sekolah.</p>
          <div>
            <Link className="btn" href="/baru">
              Daftarkan sekolah
            </Link>
          </div>
        </section>
      </div>
    </Page>
  );
}

function ConsentUpdate({ school, reload }: { school: School; reload: () => void }) {
  return (
    <Form className="card form" onSubmit={() => call(api.POST("/api/v1/school/consent", { body: { consentVersion: school.consentVersion } })).then(reload)}>
      {({ busy }) => (
        <>
          <h2 className="heading">
            <ShieldCheckIcon size={18} aria-hidden /> Persetujuan data diperbarui
          </h2>
          <DataConsent />
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Menyimpan…" : "Setujui versi baru"}
          </button>
        </>
      )}
    </Form>
  );
}

function PlanPrompt({ school }: { school: School }) {
  const admin = school.role === "ADMIN";
  return (
    <Prompt title={school.plan.phase === "unpaid" ? "Paket sekolah belum aktif" : "Paket sekolah berakhir"}>
      <p>{admin ? "Data tetap tersimpan. Aktifkan paket untuk membuka dashboard." : "Data tetap tersimpan. Hubungi admin sekolah."}</p>
      {admin && (
        <Link className="btn btn-primary" href="/langganan">
          Buka paket sekolah
        </Link>
      )}
    </Prompt>
  );
}

function Gate({ school, reload, children }: Session & { children: ReactNode }) {
  const pathname = usePathname();
  // An invitation for someone else on this device still needs the join page, which offers to switch accounts.
  const invited = useFragment("undangan") !== "";
  if (!school) {
    if (pathname === "/beranda") return <Onboarding />;
    if (withoutSchool.includes(pathname)) return children;
    return (
      <Page title="Ringkasan">
        <Prompt title="Belum terdaftar di sekolah">
          <div className="actions">
            <Link className="btn btn-primary" href="/gabung">
              <UserPlusIcon size={18} aria-hidden /> Gabung sekolah
            </Link>
            <Link className="btn" href="/baru">
              <FilePlusIcon size={18} aria-hidden /> Buat sekolah
            </Link>
          </div>
        </Prompt>
      </Page>
    );
  }
  if (pathname === "/akun" || (pathname === "/gabung" && invited)) return children;
  if (pathname === "/baru" || pathname === "/gabung") {
    return (
      <Page title={pathname === "/baru" ? "Buat sekolah" : "Gabung sekolah"}>
        <Prompt title={`Sudah terdaftar di ${school.name}`}>
          <Link className="btn btn-primary" href="/beranda">
            Buka ringkasan
          </Link>
        </Prompt>
      </Page>
    );
  }
  if (school.role === "TEACHER") {
    return (
      <Page title="Ringkasan">
        <Prompt title="Jadwal dan kelas resmi Anda ada di ImajiLearn Guru">
          <a className="btn btn-primary" href={`${school.guruUrl}/beranda`}>
            Buka ImajiLearn Guru
          </a>
        </Prompt>
      </Page>
    );
  }
  if (school.consentRequired) {
    return (
      <Page title="Ringkasan">
        <ConsentUpdate school={school} reload={reload} />
      </Page>
    );
  }
  // During the grace period admins can still download the archive and the locked reports there.
  const archive = school.plan.phase === "grace" && school.role === "ADMIN" && ["/kelas-resmi", "/laporan"].includes(pathname);
  if (school.plan.phase === "active" || archive || withoutPlan.includes(pathname)) return children;
  return (
    <Page title="Ringkasan">
      <PlanPrompt school={school} />
    </Page>
  );
}

export function SchoolFrame({ children }: { children: ReactNode }) {
  const { data: school, error, reload } = useLoad("school", () => call(api.GET("/api/v1/school")));
  const known = school !== undefined || error?.status === 404;
  return (
    <SessionContext value={{ school, reload }}>
      <Shell>
        {known ? (
          <Gate school={school} reload={reload}>
            {children}
          </Gate>
        ) : (
          <Page title="Ringkasan">{error ? <Failure error={error} retry={reload} /> : <Loading label="Memuat data sekolah…" />}</Page>
        )}
      </Shell>
    </SessionContext>
  );
}

/** For pages with a smaller audience than all staff. The API enforces the same rule. */
export function AdminOnly({ children }: { children: ReactNode }) {
  const { school } = useSchool();
  if (school.role === "ADMIN") return children;
  return (
    <Prompt title="Akses khusus admin sekolah">
      <Link className="btn" href="/beranda">
        Kembali ke ringkasan
      </Link>
    </Prompt>
  );
}
