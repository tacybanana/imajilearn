"use client";

import { classYear, loadClassrooms, Problem, useToday } from "@guru/classwork/shell";
import { termOf } from "@guru/classwork/term";
import { Mascot } from "@guru/mascot";
import { Skeleton } from "@guru/skeleton";
import type { Schemas } from "@imajilearn/api-client";
import { SelectField, useI18n, useLoad } from "@imajilearn/ui";
import Link from "next/link";
import { useState, type ReactNode } from "react";

/** Lets a teacher pick a class, starting with one of this school year. */
export function ClassChoice({ children }: { children: (classroom: Schemas["Classroom"]) => ReactNode }) {
  const { t } = useI18n();
  const { year } = termOf(useToday());
  const [id, setId] = useState("");
  const { data, error, reload } = useLoad("classrooms", loadClassrooms);
  if (!data) return error ? <Problem error={error} retry={reload} /> : <Skeleton label={t("pwa.loadingClassrooms")} />;
  const classroom = data.find((item) => item.id === id) ?? data.find((item) => item.academicYear === year) ?? data[0];
  if (!classroom) {
    return (
      <div className="mobile-empty">
        <Mascot kind="correction" />
        <div>
          <h2>{t("pwa.noClassrooms")}</h2>
          <p>
            {t("pwa.createRosterFirst")} <Link href="/kelas">{t("pwa.classesAndGrades")}</Link>
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="class-page">
      <SelectField label={t("pwa.class")} value={classroom.id} onChange={(event) => setId(event.target.value)}>
        {data.map((item) => (
          <option key={item.id} value={item.id}>
            {t("pwa.className", { name: item.name })} ({classYear(item)})
          </option>
        ))}
      </SelectField>
      {children(classroom)}
    </div>
  );
}
