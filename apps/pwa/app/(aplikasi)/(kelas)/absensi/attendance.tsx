"use client";

import { DaySheet, yearRange } from "@guru/(ruang)/kelas/attendance-tab";
import { useMarkText } from "@guru/classwork/marks";
import { Problem, useToday } from "@guru/classwork/shell";
import { Skeleton } from "@guru/skeleton";
import { api, call, type Schemas } from "@imajilearn/api-client";
import { dayText, useI18n, useLoad } from "@imajilearn/ui";
import { useState } from "react";
import { PageTitle } from "../../shell";
import { ClassChoice } from "../class-choice";

type Classroom = Schemas["Classroom"];

export function Attendance() {
  const { t } = useI18n();
  return (
    <>
      <PageTitle title={t("pwa.attendance")} />
      <ClassChoice>{(classroom) => <ClassAttendance key={classroom.id} classroom={classroom} />}</ClassChoice>
    </>
  );
}

function ClassAttendance({ classroom }: { classroom: Classroom }) {
  const range = yearRange(classroom, useToday());
  const [month, setMonth] = useState(range.start.slice(0, 7));
  const [saves, setSaves] = useState(0);
  return (
    <>
      <DaySheet classroom={classroom} {...range} onDay={(day) => setMonth(day.slice(0, 7))} onSaved={() => setSaves(saves + 1)} />
      <Recap key={saves} classroom={classroom} month={month} />
    </>
  );
}

function Recap({ classroom, month }: { classroom: Classroom; month: string }) {
  const { t, lang } = useI18n();
  const text = useMarkText();
  const params = { path: { id: classroom.id }, query: { month } };
  const { data, error, reload } = useLoad(month, () => call(api.GET("/api/v1/classrooms/{id}/attendance", { params })));
  const flagged = new Set(data?.attention.map((item) => item.studentId));
  const roster = new Map(data?.roster.map((student) => [student.id, student]));
  return (
    <section className="class-part" aria-labelledby="recap-title">
      <h3 id="recap-title">
        {t("pwa.recap")} {dayText(month, lang, { month: "long", year: "numeric" })}
      </h3>
      {!data ? (
        error ? (
          <Problem error={error} retry={reload} />
        ) : (
          <Skeleton label={t("pwa.loadingRecap")} />
        )
      ) : data.recordedDays === 0 ? (
        <p className="info-note">{t("pwa.emptyRecap")}</p>
      ) : (
        <>
          <p className="counts">{t("pwa.recapStats", { count: data.recordedDays, percent: data.averageRate === null ? "—" : `${data.averageRate}%` })}</p>
          <ul className="recap-list">
            {data.students.map((row) => (
              <li key={row.studentId} className={flagged.has(row.studentId) ? "is-alert" : undefined}>
                <span>
                  {roster.get(row.studentId)?.rollNumber}. {roster.get(row.studentId)?.name}
                  <small>
                    {text.presence(row)}
                    {flagged.has(row.studentId) && t("pwa.needsAttention")}
                  </small>
                </span>
                <strong>{row.presentRate === null ? "—" : `${row.presentRate}%`}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
