"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Notice, Ready, dayText, useLoad } from "@imajilearn/ui";
import { clock, schoolYear } from "@imajilearn/ui/official";
import { Filter, Kpis, LiveBadge, PrintHeading, TabSet, TableFrame, numberText, type TabItem } from "@imajilearn/ui/review";
import { roleLabel } from "@imajilearn/ui/school";
import { ArrowsLeftRightIcon, CalendarCheckIcon, CheckCircleIcon, EyeIcon, NotebookIcon, PlusIcon, TargetIcon, UsersIcon, XIcon, type Icon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Letterhead } from "../dokumen/letterhead";
import { useSchool } from "../school-frame";

type Overview = Schemas["Overview"];
type Group = Schemas["ClassGroup"];
type Readiness = Schemas["Readiness"];
type LessonRecord = Schemas["LessonRecord"];

const tabs: TabItem<"grades" | "presence" | "lessons" | "teachers">[] = [
  { id: "grades", label: "Nilai kelas resmi", icon: TargetIcon },
  { id: "presence", label: "Kehadiran kelas", icon: CalendarCheckIcon },
  { id: "lessons", label: "Catatan pelaksanaan", icon: NotebookIcon },
  { id: "teachers", label: "Kesiapan guru", icon: UsersIcon },
];

const readinessItems = (counts: Readiness, note?: string) => [
  { label: "Materi diajukan", value: counts.materials, note },
  { label: "Media diajukan", value: counts.media, note: "bacaan, slide, lagu, dan visual" },
  { label: "LKPD diajukan", value: counts.worksheets },
  { label: "Naskah asesmen", value: counts.exams, note: `${counts.blueprints} dengan kisi-kisi lengkap` },
];

type Column = { label: string; value: (group: Group) => string | number | null };

const gradeColumns: Column[] = [
  { label: "Siswa dinilai", value: (group) => group.students },
  { label: "Rata-rata", value: (group) => numberText(group.value) },
];
const presenceColumns: Column[] = [
  { label: "Siswa", value: (group) => group.students },
  { label: "Hari tercatat", value: (group) => group.days },
  { label: "Rata-rata hadir", value: (group) => numberText(group.value, "%") },
];

function GroupTable({ label, groups, columns, named = true }: { label: string; groups: Group[]; columns: Column[]; named?: boolean }) {
  const hidden = groups.filter((group) => group.students === null).length;
  return (
    <>
      {hidden > 0 && <Notice>{hidden} kelompok dengan kurang dari 5 siswa disembunyikan dan tidak dihitung dalam total.</Notice>}
      {groups.length === 0 ? (
        <p className="state">Belum ada data pada periode ini.</p>
      ) : (
        <TableFrame label={label}>
          <thead>
            <tr>
              <th scope="col">Kelas</th>
              {columns.map((column) => (
                <th key={column.label} scope="col" className="num">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={`${group.classId}:${group.day}:${group.title}`}>
                <th scope="row">
                  {group.class}
                  {group.title && `, ${group.title}`}
                  <small>{[group.day && dayText(group.day, "id"), named && group.teacher].filter(Boolean).join(" · ")}</small>
                </th>
                {group.students === null ? (
                  <td colSpan={columns.length} className="muted">
                    Data terlalu sedikit (&lt; 5 siswa)
                  </td>
                ) : (
                  columns.map((column) => (
                    <td key={column.label} className="num">
                      {column.value(group)}
                    </td>
                  ))
                )}
              </tr>
            ))}
          </tbody>
        </TableFrame>
      )}
    </>
  );
}

const lessonStatus: Record<LessonRecord["status"], { label: string; icon: Icon; tone: string }> = {
  TAUGHT: { label: "Terlaksana", icon: CheckCircleIcon, tone: "badge-success" },
  NOT_TAUGHT: { label: "Tidak terlaksana", icon: XIcon, tone: "badge-danger" },
  REPLACED: { label: "Diganti", icon: ArrowsLeftRightIcon, tone: "badge-warning" },
};
const lessonPage = 100;

function Lessons({ records, grade }: { records: LessonRecord[]; grade: string }) {
  const [status, setStatus] = useState("");
  const [limit, setLimit] = useState(lessonPage);
  const inGrade = records.filter((record) => !grade || record.grade === Number(grade));
  const shown = inGrade.filter((record) => !status || record.status === status);
  const statuses = Object.entries(lessonStatus);
  return (
    <>
      <Kpis items={statuses.map(([id, { label }]) => ({ label, value: inGrade.filter((record) => record.status === id).length, note: `dari ${inGrade.length} catatan guru` }))} />
      <div className="review-toolbar no-print">
        <Filter label="Status" value={status} onChange={setStatus} options={[["", "Semua status"], ...statuses.map(([id, { label }]) => [id, label] as const)]} />
      </div>
      {shown.length === 0 ? (
        <p className="state">Belum ada catatan pelaksanaan pada pilihan ini.</p>
      ) : (
        <TableFrame label="Catatan pelaksanaan pembelajaran">
          <thead>
            <tr>
              <th scope="col">Waktu</th>
              <th scope="col">Guru</th>
              <th scope="col">Kelas dan mapel</th>
              <th scope="col">Status</th>
              <th scope="col">Catatan</th>
            </tr>
          </thead>
          <tbody>
            {shown.slice(0, limit).map((record) => {
              const { label, icon: StatusIcon, tone } = lessonStatus[record.status];
              return (
                <tr key={record.id}>
                  <th scope="row">
                    {dayText(record.day, "id")}
                    {record.start !== null && record.end !== null && (
                      <small>
                        {clock(record.start)} sampai {clock(record.end)}
                      </small>
                    )}
                  </th>
                  <td>{record.teacher}</td>
                  <td>
                    {record.class}
                    <small>{record.subject}</small>
                  </td>
                  <td>
                    <span className={`badge ${tone}`}>
                      <StatusIcon size={14} aria-hidden /> {label}
                    </span>
                  </td>
                  <td className="wide">
                    {record.topic}
                    {record.note && <small>Pelaksanaan: {record.note}</small>}
                    {record.reflection && <small>Refleksi: {record.reflection}</small>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableFrame>
      )}
      {shown.length > limit && (
        <div className="row no-print">
          <button type="button" className="btn" onClick={() => setLimit(limit + lessonPage)}>
            <PlusIcon size={16} aria-hidden /> Tampilkan lebih banyak
          </button>
          <span className="field-hint">
            {limit} dari {shown.length} catatan
          </span>
        </div>
      )}
    </>
  );
}

function TeacherDetail({ teacher, overview, onBack }: { teacher: Overview["teachers"][number]; overview: Overview; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const theirs = (groups: Group[]) => groups.filter((group) => group.teacherId === teacher.id);
  return (
    <article className="stack">
      <div className="no-print">
        <button type="button" className="btn" onClick={onBack}>
          <UsersIcon size={16} aria-hidden /> Kembali ke daftar guru
        </button>
      </div>
      <div className="review-head">
        <h2 ref={heading} tabIndex={-1}>
          {teacher.name}
        </h2>
        <span className="badge">{roleLabel[teacher.role]}</span>
      </div>
      <Kpis items={readinessItems(teacher)} />
      <h3>Nilai kelas resmi</h3>
      <GroupTable label={`Nilai kelas resmi · ${teacher.name}`} groups={theirs(overview.grades.groups)} columns={gradeColumns} named={false} />
      <h3>Kehadiran kelas</h3>
      <GroupTable label={`Kehadiran kelas · ${teacher.name}`} groups={theirs(overview.presence.groups)} columns={presenceColumns} named={false} />
    </article>
  );
}

function Teachers({ overview }: { overview: Overview }) {
  const [opened, setOpened] = useState("");
  const [last, setLast] = useState("");
  const teacher = overview.teachers.find((item) => item.id === opened);
  if (teacher)
    return (
      <TeacherDetail
        teacher={teacher}
        overview={overview}
        onBack={() => {
          setLast(opened);
          setOpened("");
        }}
      />
    );
  return (
    <>
      {overview.teachersHidden && <Notice>Detail guru lain hanya dapat dibuka admin sekolah.</Notice>}
      {overview.teachers.length > 0 && (
        <TableFrame label="Kesiapan perangkat per guru">
          <thead>
            <tr>
              <th scope="col">Guru</th>
              {["Materi", "Media", "LKPD", "Asesmen"].map((label) => (
                <th key={label} scope="col" className="num">
                  {label}
                </th>
              ))}
              <th scope="col">Rincian</th>
            </tr>
          </thead>
          <tbody>
            {overview.teachers.map((item) => (
              <tr key={item.id} className="review-row" onClick={() => setOpened(item.id)}>
                <th scope="row">
                  {item.name}
                  <small>{roleLabel[item.role]}</small>
                </th>
                <td className="num">{item.materials}</td>
                <td className="num">{item.media}</td>
                <td className="num">{item.worksheets}</td>
                <td className="num">{item.exams}</td>
                {/* A click on the row is a shortcut. This button serves the keyboard and screen readers. */}
                <td>
                  <button type="button" className="btn btn-small" autoFocus={item.id === last} aria-label={`Buka ${item.name}`}>
                    <EyeIcon size={16} aria-hidden /> Buka
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      )}
    </>
  );
}

export function Monitoring() {
  const { school } = useSchool();
  const { academicYear, semester } = school;
  const [tab, setTab] = useState(tabs[0]!.id);
  const [grade, setGrade] = useState("");
  const params = { query: { academicYear, semester } };
  const state = useLoad(`${academicYear}:${semester}`, () => call(api.GET("/api/v1/school/overview", { params })));
  const lessons = useLoad(tab === "lessons" ? `${academicYear}:${semester}` : null, () => call(api.GET("/api/v1/school/lesson-records", { params })));
  const inGrade = (groups: Group[]) => groups.filter((group) => !grade || group.grade === Number(grade));
  return (
    <Ready state={state}>
      {(overview) => (
        <div className="stack">
          <p className="no-print">
            <LiveBadge />
          </p>
          <Kpis items={readinessItems(overview.readiness, `dari ${overview.members} anggota aktif`)} />
          <section className="card review-sheet" aria-label="Pemantauan kelas">
            <PrintHeading
              school={<Letterhead fallback={<strong>{school.name}</strong>} />}
              title={tabs.find(({ id }) => id === tab)!.label}
              detail={`Semester ${semester}, tahun ajaran ${schoolYear(academicYear)}`}
            />
            <TabSet label="Pemantauan kelas" tabs={tabs} value={tab} onChange={setTab}>
              {tab !== "teachers" && (
                <div className="review-toolbar no-print">
                  <Filter label="Kelas" value={grade} onChange={setGrade} options={[["", "Semua kelas"], ...[1, 2, 3, 4, 5, 6].map((id) => [id, `Kelas ${id}`] as const)]} />
                </div>
              )}
              {tab === "grades" && (
                <>
                  {overview.grades.value !== null && (
                    <p>
                      <strong>{numberText(overview.grades.value)}</strong> rata-rata dari {overview.grades.records} nilai tercatat
                    </p>
                  )}
                  <GroupTable label="Nilai kelas resmi" groups={inGrade(overview.grades.groups)} columns={gradeColumns} />
                </>
              )}
              {tab === "presence" && (
                <>
                  {overview.presence.value !== null && (
                    <p>
                      <strong>{numberText(overview.presence.value, "%")}</strong> rata-rata kehadiran dari {overview.presence.records} siswa di sekolah
                    </p>
                  )}
                  <GroupTable label="Kehadiran per kelas" groups={inGrade(overview.presence.groups)} columns={presenceColumns} />
                </>
              )}
              {tab === "lessons" && <Ready state={lessons}>{({ items }) => <Lessons records={items} grade={grade} />}</Ready>}
              {tab === "teachers" && <Teachers overview={overview} />}
            </TabSet>
          </section>
        </div>
      )}
    </Ready>
  );
}
