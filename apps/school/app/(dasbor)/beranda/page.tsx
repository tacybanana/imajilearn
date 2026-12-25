"use client";

import { PageHeader, longDate } from "@imajilearn/ui";
import { CalendarCheckIcon, EnvelopeSimpleIcon, UserPlusIcon, UsersThreeIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useSchool } from "../school-frame";

export default function HomePage() {
  const { school } = useSchool();
  const { used, reserved, limit } = school.seats;
  return (
    <>
      <PageHeader title="Beranda" meta={`Semester ${school.semester}, ${school.academicYear}/${school.academicYear + 1}`}>
        <Link className="btn btn-primary" href="/anggota?undang=1">
          <UserPlusIcon size={20} aria-hidden /> Undang staf
        </Link>
      </PageHeader>
      <dl className="stats">
        <div className="card">
          <dt>
            <UsersThreeIcon size={20} aria-hidden /> Staf aktif
          </dt>
          <dd>
            {used} <small>dari {limit} kursi</small>
          </dd>
        </div>
        <div className="card">
          <dt>
            <EnvelopeSimpleIcon size={20} aria-hidden /> Undangan berlaku
          </dt>
          <dd>{reserved}</dd>
        </div>
        <div className="card">
          <dt>
            <CalendarCheckIcon size={20} aria-hidden /> Paket aktif sampai
          </dt>
          <dd className="stat-date">{longDate(school.plan.activeUntil!)}</dd>
        </div>
      </dl>
    </>
  );
}
