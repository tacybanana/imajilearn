"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Form, Loading, RequireAccount, Ready, Shell, useLoad, type NavGroup } from "@imajilearn/ui";
import { ConsentCheck, DataPolicy } from "@imajilearn/ui/school";
import { ChalkboardTeacherIcon, CreditCardIcon, GearIcon, HouseIcon, LockKeyIcon, UserCircleIcon, UsersThreeIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useEffect, type ReactNode } from "react";
import { Brand } from "../brand";

type School = Schemas["School"];

const SchoolContext = createContext<{ school: School; reload: () => void } | null>(null);

export function useSchool() {
  const value = use(SchoolContext);
  if (!value) throw new Error("useSchool must be used inside SchoolFrame");
  return value;
}

/** Pages that stay open without an active plan. The API applies the same rule. */
const withoutPlan = ["/langganan", "/pengaturan", "/akun"];

function navigation(role: School["role"]): NavGroup[] {
  const admin = role === "ADMIN";
  return [
    {
      items: [
        { href: "/beranda", label: "Beranda", icon: HouseIcon },
        { href: "/anggota", label: "Anggota", icon: UsersThreeIcon },
      ],
    },
    {
      label: "Pengaturan",
      items: [
        ...(admin
          ? [
              { href: "/pengaturan", label: "Profil sekolah", icon: GearIcon },
              { href: "/langganan", label: "Langganan", icon: CreditCardIcon },
            ]
          : []),
        { href: "/akun", label: "Akun", icon: UserCircleIcon },
      ],
    },
  ];
}

function PlanGate({ school }: { school: School }) {
  const admin = school.role === "ADMIN";
  return (
    <div className="state">
      <LockKeyIcon size={28} aria-hidden />
      <p>
        {school.plan.phase === "unpaid" ? "Aktifkan paket sekolah untuk membuka dasbor." : "Paket sekolah sudah berakhir. Data tetap tersimpan."}
        {!admin && " Hubungi admin sekolah."}
      </p>
      {admin && (
        <Link className="btn btn-primary" href="/langganan">
          <CreditCardIcon size={20} aria-hidden /> Buka Langganan
        </Link>
      )}
    </div>
  );
}

function ConsentGate({ school, reload }: { school: School; reload: () => void }) {
  return (
    <section className="card narrow">
      <h1>Kebijakan data {school.name}</h1>
      <DataPolicy />
      <Form onSubmit={() => call(api.POST("/api/v1/school/consent", { body: { consentVersion: school.consentVersion } })).then(reload)}>
        {({ busy }) => (
          <>
            <ConsentCheck />
            <button className="btn btn-primary" disabled={busy}>
              Setujui kebijakan
            </button>
          </>
        )}
      </Form>
    </section>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const state = useLoad("school", () => call(api.GET("/api/v1/school")));
  const missing = state.error?.status === 404;
  useEffect(() => {
    if (missing) router.replace("/baru");
  }, [missing, router]);
  if (missing) return <Loading />;
  return (
    <Ready state={state}>
      {(school) => {
        if (school.role === "TEACHER") {
          return (
            <main className="state">
              <ChalkboardTeacherIcon size={36} aria-hidden />
              <h1>{school.name}</h1>
              <p>Jadwal dan kelas resmimu ada di ImajiLearn Guru.</p>
              <a className="btn btn-primary" href={`${school.guruUrl}/beranda`}>
                Buka ImajiLearn Guru
              </a>
            </main>
          );
        }
        const open = school.plan.phase === "active" || withoutPlan.includes(pathname);
        return (
          <SchoolContext value={{ school, reload: state.reload }}>
            <Shell brand={<Brand />} groups={navigation(school.role)} context={<p className="school-name">{school.name}</p>}>
              {school.consentRequired ? <ConsentGate school={school} reload={state.reload} /> : open ? children : <PlanGate school={school} />}
            </Shell>
          </SchoolContext>
        );
      }}
    </Ready>
  );
}

export function SchoolFrame({ children }: { children: ReactNode }) {
  return (
    <RequireAccount>
      <Frame>{children}</Frame>
    </RequireAccount>
  );
}
