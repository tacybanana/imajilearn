"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import { AwardIcon, ClipboardListIcon, ExternalLinkIcon, MessageCircleIcon, TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { remediable, type Book } from "../../classwork/cells";
import { GuardianMessage } from "../../classwork/guardian-message";
import { sourceHref } from "../../classwork/source-document";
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
    columns: columns
      .map(({ id, title, documentId, documentKind }) => ({ id, title, exam: documentKind === "exam" ? documentId : null, rows: below((grade) => grade.cells[id]?.rounded) }))
      .filter(({ rows }) => rows.length > 0),
  };
}

export function FollowUp({ view, semester }: { view: Book; semester: Semester }) {
  const { t } = useI18n();
  const [writing, setWriting] = useState<Student>();
  const { stats, settings, students } = view;
  const { final, columns } = remedialGroups(view);
  const groups = [...(final.length ? [{ id: "final", title: `${t("class.finalGrade1355")} ${settings.kktp}`, exam: null, rows: final }] : []), ...columns];
  const listed = new Set(groups.flatMap(({ rows }) => rows.map(({ student }) => student.id)));
  const guardians = students.filter((student) => listed.has(student.id) && !student.leftOn);
  const create = `/ujian?${new URLSearchParams({ create: "1", type: "remedial", subject: view.subject.name, grade: String(view.classroom.grade), semester: String(semester) })}`;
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
        <div className="card-head">
          <h3>
            <TriangleAlertIcon size={20} aria-hidden />
            {t("class.needsRemediationKktp")} {settings.kktp})
          </h3>
          <Link className="btn btn-row" href={create}>
            <ClipboardListIcon size={15} aria-hidden />
            {t("class.createNewRemedialQuestions")}
          </Link>
        </div>
        {groups.length === 0 ? (
          <p className="all-passed">{t("class.noStudentsAreCurrentlyBelowKktp")}</p>
        ) : (
          <ul className="remedial-list">
            {groups.map(({ id, title, exam, rows }) => (
              <li key={id} className={`remedial-item${id === "final" ? " is-final" : ""}`}>
                <div>
                  <strong>
                    {title} ({t("class.studentCount", { count: rows.length })})
                  </strong>
                  <div className="remedial-students">{rows.map(({ student, value }) => `${student.name} (${value})`).join(", ")}</div>
                </div>
                <Link className="btn btn-row" href={exam ? sourceHref("exam", exam) : create}>
                  {id === "final" && <ClipboardListIcon size={14} aria-hidden />}
                  {t(id === "final" ? "class.createRemedialQuestions" : "class.openExamStudio")}
                  {id !== "final" && <ExternalLinkIcon size={14} aria-hidden />}
                </Link>
                {exam && (
                  <Link className="btn btn-row" href={`/ruang-kelas?kelas=${view.classroom.id}&bagikan=EXAM&sumber=${exam}`}>
                    {t("class.shareToClassroom")}
                    <ExternalLinkIcon size={14} aria-hidden />
                  </Link>
                )}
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
