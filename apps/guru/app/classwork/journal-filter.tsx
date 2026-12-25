"use client";

import { api, call } from "@imajilearn/api-client";
import { SelectField, TextField, useI18n, useLoad } from "@imajilearn/ui";
import { useState } from "react";
import { classYear, loadClassrooms, loadSubjects, useToday } from "./shell";

export type JournalStart = { month?: string; classId?: string; subjectId?: string };

const isMonth = (value = "") => /^20\d{2}-(0[1-9]|1[0-2])$/.test(value);

/** The journal of one month, narrowed to a class or a subject. */
export function useJournal(start: JournalStart) {
  const today = useToday();
  const [month, setMonth] = useState(isMonth(start.month) ? start.month! : today.slice(0, 7));
  const [classroomId, setClassroomId] = useState(start.classId ?? "");
  const [subjectId, setSubjectId] = useState(start.subjectId ?? "");
  // The filters only offer more choices once these arrive, so a failure here is not shown.
  const classrooms = useLoad("classrooms", loadClassrooms).data ?? [];
  const subjects = useLoad("subjects", loadSubjects).data ?? [];
  const filter = { month, ...(classroomId && { classroomId }), ...(subjectId && { subjectId }) };
  const state = useLoad(JSON.stringify(filter), () => call(api.GET("/api/v1/journal", { params: { query: filter } })));
  /** The same filter in the address of the journal and its print page. */
  const query = new URLSearchParams({ bulan: month, ...(classroomId && { kelas: classroomId }), ...(subjectId && { mapel: subjectId }) }).toString();
  const exportQuery = new URLSearchParams(filter).toString();
  return { month, setMonth, classroomId, setClassroomId, subjectId, setSubjectId, classrooms, subjects, state, query, exportQuery };
}

export function JournalFilters({ filter }: { filter: ReturnType<typeof useJournal> }) {
  const { t } = useI18n();
  const { month, setMonth, classroomId, setClassroomId, subjectId, setSubjectId, classrooms, subjects } = filter;
  return (
    <>
      <TextField label={t("class.month")} type="month" value={month} onChange={(event) => isMonth(event.target.value) && setMonth(event.target.value)} />
      <SelectField label={t("class.class")} value={classroomId} onChange={(event) => setClassroomId(event.target.value)}>
        <option value="">{t("class.allClasses")}</option>
        {classrooms.map((item) => (
          <option key={item.id} value={item.id}>
            {t("class.class")} {item.name} ({classYear(item)})
          </option>
        ))}
      </SelectField>
      <SelectField label={t("class.subject")} value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
        <option value="">{t("class.allSubjects")}</option>
        {subjects.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </SelectField>
    </>
  );
}
