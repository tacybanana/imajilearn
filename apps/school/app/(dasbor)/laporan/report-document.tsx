"use client";

import type { Schemas } from "@imajilearn/api-client";
import { mediumDate } from "@imajilearn/ui";
import { schoolYear } from "@imajilearn/ui/official";
import { focusLabel, numberText, workKinds } from "@imajilearn/ui/review";
import type { ReactNode } from "react";
import { useBranding } from "../dokumen/branding";
import { Letterhead, PrincipalSignature } from "../dokumen/letterhead";
import { useSchool } from "../school-frame";

type Report = Schemas["ReportDetail"];

function Table({ title, columns, rows, empty = "" }: { title: string; columns: string[]; rows: ReactNode[][]; empty?: string }) {
  return (
    <section>
      <h3>{title}</h3>
      {rows.length === 0 ? (
        <p>{empty}</p>
      ) : (
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([first, ...rest], index) => (
              <tr key={index}>
                <th scope="row">{first}</th>
                {rest.map((cell, column) => (
                  <td key={column}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

const Hidden = ({ count }: { count: number }) => count > 0 && <p>{count} kelompok tidak dirinci karena data terlalu sedikit (&lt; 5 siswa).</p>;

export function ReportDocument({ report, paper }: { report: Report; paper: string }) {
  const { principal } = useBranding(useSchool().school).branding;
  const { school, overview, submissions, notes, methodology } = report.figures;
  const { readiness, grades, presence } = overview;
  const read = notes.filter((note) => note.acknowledgedAt).length;
  return (
    <div className="document-scroll" data-paper={paper} role="region" aria-label="Pratinjau laporan" tabIndex={0}>
      <article className="document">
        {!report.lockedAt && <span className="document-stamp">Draf, belum dikunci</span>}
        <Letterhead
          fallback={
            <header className="document-plain-head">
              <strong>{school.name}</strong>
              <small>{[school.district, school.npsn && `NPSN ${school.npsn}`].filter(Boolean).join(", ")}</small>
            </header>
          }
        />
        <div className="document-title">
          <h2>{report.title}</h2>
        </div>
        <dl className="document-details">
          <div>
            <dt>Sekolah</dt>
            <dd>{school.name}</dd>
          </div>
          <div>
            <dt>Periode</dt>
            <dd>
              Semester {report.semester}, tahun ajaran {schoolYear(report.academicYear)}
            </dd>
          </div>
          <div>
            <dt>Disusun oleh</dt>
            <dd>{report.createdBy}</dd>
          </div>
          {report.lockedAt && (
            <div>
              <dt>Dikunci</dt>
              <dd>
                {report.lockedBy}, {mediumDate(report.lockedAt)}
              </dd>
            </div>
          )}
        </dl>
        <Table
          title="Ringkasan"
          columns={["Indikator", "Nilai"]}
          rows={[
            ["Anggota aktif", overview.members],
            ["Materi diajukan", readiness.materials],
            ["LKPD diajukan", readiness.worksheets],
            ["Naskah ujian", `${readiness.exams} (${readiness.blueprints} dengan kisi-kisi lengkap)`],
            ["Rata-rata nilai", numberText(grades.value)],
            ["Kehadiran", numberText(presence.value, "%")],
            ["Perangkat diajukan", submissions.length],
            ["Catatan supervisi", `${notes.length} (${read} sudah dibaca guru)`],
          ]}
        />
        {!overview.teachersHidden && (
          <Table
            title="Kesiapan per guru"
            empty="Belum ada anggota aktif pada periode ini."
            columns={["Guru", "Materi", "LKPD", "Ujian", "Kisi-kisi lengkap"]}
            rows={overview.teachers.map((teacher) => [teacher.name, teacher.materials, teacher.worksheets, teacher.exams, teacher.blueprints])}
          />
        )}
        <div>
          <Table
            title="Nilai per kelas"
            empty="Belum ada data nilai yang dapat ditampilkan."
            columns={["Kelas", "Penilaian", "Siswa", "Rata-rata"]}
            rows={grades.groups.map((group) => [group.class, group.title, group.students, numberText(group.value)])}
          />
          <Hidden count={grades.hidden} />
        </div>
        <div>
          <Table
            title="Kehadiran per kelas"
            empty="Belum ada data kehadiran yang dapat ditampilkan."
            columns={["Kelas", "Siswa", "Hari tercatat", "Kehadiran"]}
            rows={presence.groups.map((group) => [group.class, group.students, group.days, numberText(group.value, "%")])}
          />
          <Hidden count={presence.hidden} />
        </div>
        <Table
          title="Perangkat yang diajukan"
          empty="Belum ada perangkat yang diajukan."
          columns={["Judul", "Jenis", "Guru", "Mapel", "Diajukan"]}
          rows={submissions.map((item) => [item.title, workKinds[item.kind], item.teacher, item.subject || "Tidak dicantumkan", mediumDate(item.at)])}
        />
        <Table
          title="Supervisi"
          empty="Belum ada catatan supervisi yang dibagikan."
          columns={["Guru", "Fokus", "Dibagikan", "Tindak lanjut", "Dibaca guru"]}
          rows={notes.map((note) => [
            note.teacher,
            focusLabel[note.focus],
            mediumDate(note.sharedAt),
            note.followUp ? "Ada" : "Tidak ada",
            note.acknowledgedAt ? mediumDate(note.acknowledgedAt) : "Belum",
          ])}
        />
        <section>
          <h3>Metodologi</h3>
          <ol>
            {methodology.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          {report.note && <p style={{ whiteSpace: "pre-line" }}>{report.note}</p>}
        </section>
        <footer>
          {principal.trim() ? (
            <PrincipalSignature />
          ) : (
            <div>
              <p>Kepala sekolah</p>
              <span />
              <p>(nama dan tanda tangan)</p>
            </div>
          )}
        </footer>
      </article>
    </div>
  );
}
