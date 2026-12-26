"use client";

import { api, call } from "@imajilearn/api-client";
import { mediumDate, useLoad } from "@imajilearn/ui";
import { roleLabel } from "@imajilearn/ui/school";
import { BuildingsIcon, EnvelopeSimpleOpenIcon, GraduationCapIcon, ShieldCheckIcon, UsersIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useSchool } from "../school-frame";
import { Page } from "../shell";

export default function OverviewPage() {
  const { school } = useSchool();
  const { data: members } = useLoad("members", () => call(api.GET("/api/v1/school/members")));
  const { used, reserved, limit } = school.seats;
  const joined = members?.items.find((member) => member.id === school.membershipId)?.joinedAt;
  return (
    <Page title="Ringkasan">
      <dl className="kpis">
        <div>
          <dt>Anggota aktif</dt>
          <dd>{used}</dd>
        </div>
        <div>
          <dt>Undangan aktif</dt>
          <dd>{reserved}</dd>
        </div>
        <div>
          <dt>Kursi tersisa</dt>
          <dd>{Math.max(0, limit - used - reserved)}</dd>
        </div>
      </dl>
      <section className="card stack">
        <h2 className="heading">
          <BuildingsIcon size={18} aria-hidden /> Profil sekolah
        </h2>
        <dl className="facts">
          <div>
            <dt>Nama</dt>
            <dd>{school.name}</dd>
          </div>
          <div>
            <dt>NPSN</dt>
            <dd className="mono">
              {school.npsn || "Belum diisi"}{" "}
              {school.npsn && (
                <span className={school.npsnStatus === "verified" ? "badge badge-success" : "badge"}>
                  {school.npsnStatus === "verified" ? "Terverifikasi" : "Belum terverifikasi"}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt>Kabupaten/kota</dt>
            <dd>{school.district || "Belum diisi"}</dd>
          </div>
          <div>
            <dt>Tahun ajaran</dt>
            <dd className="mono">
              {school.academicYear}/{school.academicYear + 1}, semester {school.semester}
            </dd>
          </div>
          <div>
            <dt>Peran</dt>
            <dd>{roleLabel[school.role]}</dd>
          </div>
          <div>
            <dt>Bergabung</dt>
            <dd className="mono">{joined ? mediumDate(joined) : "…"}</dd>
          </div>
        </dl>
      </section>
      <div className="grid">
        <Link className="card" href="/anggota">
          <UsersIcon size={20} aria-hidden /> Kelola anggota
        </Link>
        <Link className="card" href="/undangan">
          <EnvelopeSimpleOpenIcon size={20} aria-hidden /> Undang guru
        </Link>
        <Link className="card" href="/kelas-resmi">
          <GraduationCapIcon size={20} aria-hidden /> Kelas resmi
        </Link>
        {school.role === "ADMIN" && (
          <Link className="card" href="/langganan">
            <ShieldCheckIcon size={20} aria-hidden /> Paket sekolah
          </Link>
        )}
      </div>
    </Page>
  );
}
