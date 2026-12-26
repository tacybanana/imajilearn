"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { dayText, ErrorNotice, SelectField, TextField, useAction, useI18n, useLoad } from "@imajilearn/ui";
import { useId, useState } from "react";
import { allPresent, MarkDifference, MarkList, marksBody, marksOf, useMarkText, type Marks } from "../../classwork/marks";
import { classYear, Problem, SemesterOptions, useToday } from "../../classwork/shell";
import { semesterOf, termOf } from "../../classwork/term";
import { useNotify } from "../../notify";
import { Skeleton } from "../../skeleton";

type Classroom = Schemas["Classroom"];
type Sheet = Schemas["Sheet"];

const longDay = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;
const monthOnly = { month: "long", year: "numeric" } as const;

/** The days of a school year that can have attendance, and the one to start with. */
export function yearRange(classroom: Classroom, today: string) {
  const first = `${classroom.academicYear}-07-01`;
  const yearEnd = `${classroom.academicYear + 1}-06-30`;
  const last = today < yearEnd ? today : yearEnd;
  return { first, last, start: last < first ? first : last };
}

/** Attendance of a personal class: one sheet per day, and the recap of a month or a semester. */
export function AttendanceTab({ classroom }: { classroom: Classroom }) {
  const { first, last, start: today } = yearRange(classroom, useToday());
  const [start] = useState(today);
  const [saves, setSaves] = useState(0);
  return (
    <div className="tab-panel">
      <DaySheet classroom={classroom} start={start} first={first} last={last} onSaved={() => setSaves((count) => count + 1)} />
      <Recap key={saves} classroom={classroom} start={start} first={first} />
    </div>
  );
}

type DayProps = { classroom: Classroom; start: string; first: string; last: string; onDay?: (day: string) => void; onSaved: () => void };

export function DaySheet({ classroom, start, first, last, onDay, onSaved }: DayProps) {
  const { t, lang } = useI18n();
  const [day, setDay] = useState(start);
  const title = useId();
  const path = { id: classroom.id, day };
  const state = useLoad(`${classroom.id}|${day}`, () => call(api.GET("/api/v1/classrooms/{id}/attendance/{day}", { params: { path } })));
  const choose = (next: string) => {
    if (!next) return;
    setDay(next);
    onDay?.(next);
  };
  const dayField = (
    <div className="filters">
      <TextField label={t("class.date")} type="date" min={first} max={last} value={day} onChange={(event) => choose(event.target.value)} />
      <span className="session-day">{dayText(day, lang, longDay)}</span>
    </div>
  );
  if (state.data) {
    return (
      <SheetForm
        key={`${day}|${state.data.version}`}
        classroomId={classroom.id}
        sheet={state.data}
        onReload={state.reload}
        onSaved={() => {
          state.reload();
          onSaved();
        }}
      >
        {dayField}
      </SheetForm>
    );
  }
  return (
    <section className="session-part" aria-labelledby={title}>
      <div className="session-part-head">
        <h3 id={title}>{t("class.recordOrCorrectAttendance")}</h3>
        <button type="button" className="btn" disabled>
          {t("class.markAllPresent")}
        </button>
      </div>
      {dayField}
      {state.error ? <Problem error={state.error} retry={state.reload} /> : <Skeleton label={t("class.loadingAttendance")} />}
    </section>
  );
}

function SheetForm({
  classroomId,
  sheet,
  onReload,
  onSaved,
  children,
}: {
  classroomId: string;
  sheet: Sheet;
  onReload: () => void;
  onSaved: () => void;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const notify = useNotify();
  const text = useMarkText();
  const title = useId();
  const { run, busy, error } = useAction();
  const { students } = sheet;
  const saved = sheet.version > 0;
  const [marks, setMarks] = useState<Marks>(() => marksOf(students, sheet.marks));
  const [dirty, setDirty] = useState(false);
  const [newer, setNewer] = useState<Sheet>();
  const change = (next: Marks) => {
    setMarks(next);
    setDirty(true);
  };
  const path = { id: classroomId, day: sheet.day };
  const save = (version: number) =>
    run(async () => {
      setNewer(undefined);
      try {
        await call(api.PUT("/api/v1/classrooms/{id}/attendance/{day}", { params: { path }, body: { version, marks: marksBody(students, marks) } }));
      } catch (caught) {
        if ((caught as { code?: string }).code !== "VERSION_CONFLICT") throw caught;
        setNewer(await call(api.GET("/api/v1/classrooms/{id}/attendance/{day}", { params: { path } })));
        return;
      }
      notify(t("class.attendanceSaved"));
      onSaved();
    });
  return (
    <section className="session-part" aria-labelledby={title}>
      <div className="session-part-head">
        <h3 id={title}>{t("class.recordOrCorrectAttendance")}</h3>
        <button type="button" className="btn" disabled={students.length === 0 || busy} onClick={() => change(allPresent(students, marks))}>
          {t("class.markAllPresent")}
        </button>
      </div>
      {children}
      {students.length === 0 ? (
        <p className="info-note">{t("class.noStudentsAreActiveOnThisDate")}</p>
      ) : (
        <>
          <p className="counts" role="status" aria-live="polite">
            {text.counts(students, marks)}
            {t(saved ? "class.attendanceSaved2" : "class.unsaved")}
          </p>
          <MarkList students={students} marks={marks} disabled={busy} noteLabel={t("class.note")} onMark={(id, mark) => change({ ...marks, [id]: mark })} />
        </>
      )}
      {newer && (
        <section className="conflict" role="alert" aria-label={t("class.compareVersions")}>
          <h3>{t("class.attendanceForThisDateWasChangedOn")}</h3>
          <MarkDifference students={students} mine={marks} saved={marksOf(newer.students, newer.marks)} />
          <div className="session-actions">
            <button type="button" className="btn" disabled={busy} onClick={onReload}>
              {t("class.useSavedVersion")}
            </button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => save(newer.version)}>
              {t(busy ? "class.saving" : "class.useMyVersion")}
            </button>
          </div>
        </section>
      )}
      <ErrorNotice error={error} />
      <div className="session-actions">
        <button type="button" className="btn btn-primary" disabled={students.length === 0 || busy || Boolean(newer) || (!dirty && saved)} onClick={() => save(sheet.version)}>
          {t(busy ? "class.saving" : saved ? "class.saveCorrections" : "class.saveAttendance")}
        </button>
      </div>
    </section>
  );
}

function Recap({ classroom, start, first }: { classroom: Classroom; start: string; first: string }) {
  const { t, lang } = useI18n();
  const title = useId();
  const [mode, setMode] = useState<"month" | "semester">("month");
  const [month, setMonth] = useState(start.slice(0, 7));
  const [semester, setSemester] = useState(termOf(start).semester);
  const query = mode === "month" ? { month } : { semester };
  const state = useLoad(`${classroom.id}|${JSON.stringify(query)}`, () => call(api.GET("/api/v1/classrooms/{id}/attendance", { params: { path: { id: classroom.id }, query } })));
  const period = mode === "month" ? dayText(month, lang, monthOnly) : `Semester ${t(semester === 1 ? "class.1Odd" : "class.2Even")} ${classYear(classroom)}`;
  return (
    <section className="session-part" aria-labelledby={title}>
      <h3 id={title}>{t("class.attendanceRecap")}</h3>
      <div className="filters">
        <SelectField label={t("class.period")} value={mode} onChange={(event) => setMode(event.target.value === "month" ? "month" : "semester")}>
          <option value="month">{t("class.monthly")}</option>
          <option value="semester">{t("class.semester")}</option>
        </SelectField>
        {mode === "month" ? (
          <TextField
            label={t("class.month")}
            type="month"
            value={month}
            min={first.slice(0, 7)}
            max={`${classroom.academicYear + 1}-06`}
            onChange={(event) => event.target.value && setMonth(event.target.value)}
          />
        ) : (
          <SelectField label={t("class.semester")} value={semester} onChange={(event) => setSemester(semesterOf(event.target.value) ?? 1)}>
            <SemesterOptions />
          </SelectField>
        )}
      </div>
      {state.data ? (
        <RecapTable data={state.data} period={period} />
      ) : state.error ? (
        <Problem error={state.error} retry={state.reload} />
      ) : (
        <Skeleton label={t("class.loadingAttendanceSummary")} />
      )}
    </section>
  );
}

const percent = (value: number | null) => (value === null ? "—" : `${value}%`);

function RecapTable({ data, period }: { data: Schemas["AttendanceSummary"]; period: string }) {
  const { t, lang } = useI18n();
  if (data.recordedDays === 0) {
    return (
      <p className="info-note">
        {t("class.noAttendanceRecordedFor")} {period}.
      </p>
    );
  }
  const students = new Map(data.roster.map((student) => [student.id, student]));
  const flagged = new Set(data.attention.map((item) => item.studentId));
  return (
    <>
      <p className="counts">
        {period} · {data.recordedDays} {t("class.daysRecordedAverageAttendance")} {data.averageRate ?? "—"}%
      </p>
      {data.attention.length > 0 && (
        <div className="attention" role="status">
          <strong>
            {t("class.needsAttentionUnexcusedAbsences")} {data.threshold} {t("class.inAMonth")}
          </strong>
          <ul>
            {data.attention.map((item) => (
              <li key={`${item.studentId}-${item.month}`}>
                {item.name}: {item.absences} {t("class.unexcused")} {dayText(item.month, lang, monthOnly)}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="table-frame">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t("class.no")}</th>
              <th scope="col">{t("class.studentName")}</th>
              <th scope="col">{t("class.dayCount")}</th>
              <th scope="col">H</th>
              <th scope="col">S</th>
              <th scope="col">I</th>
              <th scope="col">A</th>
              <th scope="col">{t("class.present")}</th>
            </tr>
          </thead>
          <tbody>
            {data.students.map((row) => (
              <tr key={row.studentId}>
                <td className="num">{students.get(row.studentId)?.rollNumber}</td>
                <td className="strong">
                  {students.get(row.studentId)?.name}
                  {flagged.has(row.studentId) && <span className="attention-tag">{t("class.needsAttention")}</span>}
                </td>
                {[row.days, row.H, row.S, row.I, row.A].map((count, index) => (
                  <td key={index} className="num">
                    {count}
                  </td>
                ))}
                <td className="num">{percent(row.presentRate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
