"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import { AwardIcon, MessageCircleIcon, TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import { remediable, type Book } from "../../classwork/cells";
import { GuardianMessage } from "../../classwork/guardian-message";
import type { Semester } from "../../classwork/term";

type Student = Schemas["Student"];

/** Who is below the KKTP, on the final grade and on each assessment that can be repeated. */
function remedialGroups(view: Book) {
  const { kktp } = view.settings;
  const students = new Map(view.students.map((student) => [student.id, student]));
  const below = (score: (grade: Schemas["StudentGrade"]) => number | null | undefined) =>
    view.grades.flatMap((grade) => {
      const student = students.get(grade.studentId);
      const value = score(grade) ?? null;
      return student && value !== null && value < kktp ? [{ student, value }] : [];
    });
  const columns = view.assessments.filter((item) => remediable(item.kind));
  return {
    final: below((grade) => grade.rounded),
    columns: columns.map(({ id, title }) => ({ id, title, rows: below((grade) => grade.cells[id]?.rounded) })).filter(({ rows }) => rows.length > 0),
  };
}

export function FollowUp({ view, semester }: { view: Book; semester: Semester }) {
  const { t } = useI18n();
  const [writing, setWriting] = useState<Student>();
  const { stats, settings, students } = view;
  const { final, columns } = remedialGroups(view);
  const groups = [...(final.length ? [{ id: "final", title: `${t("class.finalGrade1355")} ${settings.kktp}`, rows: final }] : []), ...columns];
  const listed = new Set(groups.flatMap(({ rows }) => rows.map(({ student }) => student.id)));
  const guardians = students.filter((student) => listed.has(student.id) && !student.leftOn);
  const figures = [
    [t("class.graded"), `${stats.count}/${students.length}`],
    [t("class.average"), stats.mean],
    [t("class.highest"), stats.max],
    [t("class.lowest"), stats.min],
    [t("class.metKktp"), stats.passRate === null ? null : `${stats.passRate}%`],
  ];
  return (
    <section className="analysis" aria-label={t("class.classAnalysisAndFollowUp")}>
      <div className="card">
        <h3>
          <AwardIcon size={20} aria-hidden />
          {t("class.classStatistics")}
        </h3>
        <div className="stats">
          {figures.map(([label, value]) => (
            <div key={label} className="stat">
              <span>{label}</span>
              <strong>{value ?? "—"}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <h3>
          <TriangleAlertIcon size={20} aria-hidden />
          {t("class.needsRemediationKktp")} {settings.kktp})
        </h3>
        {groups.length === 0 ? (
          <p className="all-passed">{t("class.noStudentsAreCurrentlyBelowKktp")}</p>
        ) : (
          <ul className="remedial-list">
            {groups.map(({ id, title, rows }) => (
              <li key={id} className="remedial-item">
                <div>
                  <strong>
                    {title} ({t("class.studentCount", { count: rows.length })})
                  </strong>
                  <div className="remedial-students">{rows.map(({ student, value }) => `${student.name} (${value})`).join(", ")}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {guardians.length > 0 && (
          <div className="remedial-guardians">
            <strong>{t("class.tellGuardians")}</strong>
            <div className="remedial-guardian-list">
              {guardians.map((student) => (
                <button
                  key={student.id}
                  type="button"
                  className="btn btn-row"
                  aria-label={t("class.messageTheGuardianOf", { name: student.name })}
                  onClick={() => setWriting(student)}
                >
                  <MessageCircleIcon size={15} aria-hidden />
                  {student.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {writing && <GuardianMessage classroom={view.classroom} student={writing} semester={semester} startKind="REMEDIAL" onClose={() => setWriting(undefined)} />}
    </section>
  );
}
