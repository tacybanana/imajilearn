"use client";

import type { Schemas } from "@imajilearn/api-client";
import { dayText, SelectField, useI18n } from "@imajilearn/ui";
import type { ReactNode } from "react";
import { useAchievement } from "../../../classwork/achievement";
import { useBookChoice, type BookStart } from "../../../classwork/book-choice";
import { kinds } from "../../../classwork/cells";
import { distribution } from "../../../classwork/distribution";
import { classYear, Problem } from "../../../classwork/shell";
import { semesterOf } from "../../../classwork/term";
import { Skeleton } from "../../../skeleton";
import { Paper, PaperSemesters, PrintBar, useTermText } from "../../paper";
import { Nothing } from "../mini-rapor/mini-reports";

type Book = Schemas["Gradebook"];
type Grade = Schemas["StudentGrade"];

const rangeLabel = { remedial: "gradeStatus.PERLU_REMEDIAL", passed: "gradeStatus.TUNTAS", excellent: "print.excellent" };

export function Analysis({ start }: { start: BookStart }) {
  const { t } = useI18n();
  const { choices, classrooms, subjects, classroom, subject, semester, path, query, book, setClassId, setSubjectId, setSemester } = useBookChoice(start);
  const failed = choices.error ? choices : book.error ? book : undefined;
  return (
    <>
      <PrintBar back={query ? `/nilai?${query}` : "/nilai"} backLabel={t("print.backToGradebook")} ready={Boolean(book.data?.students.length)}>
        {classroom && subject && (
          <>
            <SelectField label={t("class.class")} value={classroom.id} onChange={(event) => setClassId(event.target.value)}>
              {classrooms.map((item) => (
                <option key={item.id} value={item.id}>
                  {t("class.class")} {item.name} ({classYear(item)})
                </option>
              ))}
            </SelectField>
            <SelectField label={t("class.subject")} value={subject.id} onChange={(event) => setSubjectId(event.target.value)}>
              {subjects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </SelectField>
            <SelectField label={t("class.semester")} value={semester} onChange={(event) => setSemester(semesterOf(event.target.value) ?? 1)}>
              <PaperSemesters />
            </SelectField>
          </>
        )}
      </PrintBar>
      {failed?.error ? (
        <Problem error={failed.error} retry={failed.reload} />
      ) : choices.data && !path ? (
        <Nothing title={t("print.chooseAClassAndSubject")} href="/nilai" action={t("class.openGradebook")} />
      ) : book.data ? (
        <div className="papers">
          <AnalysisPaper book={book.data} />
        </div>
      ) : (
        <div className="print-loading">
          <Skeleton label={t("print.preparingLearningOutcomesAnalysis")} />
        </div>
      )}
    </>
  );
}

function AnalysisPaper({ book }: { book: Book }) {
  const { t } = useI18n();
  const termText = useTermText();
  const achievement = useAchievement();
  const { classroom, settings, stats } = book;
  const figures = [
    [t("print.studentsAssessed"), `${stats.count}/${book.students.length}`],
    [t("class.average"), stats.mean],
    [t("class.highest"), stats.max],
    [t("class.lowest"), stats.min],
    [t("print.standardDeviation"), stats.deviation],
    [t("class.metKktp"), `${stats.passed} (${stats.passRate === null ? "—" : `${stats.passRate}%`})`],
  ];
  return (
    <Paper
      landscape
      title={t("print.learningOutcomesAnalysisAndRemediationEnrichment")}
      signer={t("print.principal")}
      facts={[
        [t("print.subject2"), book.subject.name],
        [t("print.classGrade"), `${classroom.name} ${t("print.grade")} ${classroom.grade}`],
        [t("print.schoolYear"), termText(classroom.academicYear, book.semester)],
        ["KKTP", `${settings.kktp} ${settings.enrichmentMin ? t("print.enrichment", { score: settings.enrichmentMin }) : ""}`],
      ]}
    >
      <div className="paper-stats">
        {figures.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value ?? "—"}</strong>
          </div>
        ))}
      </div>
      <div className="paper-pair">
        <Ranges book={book} />
        <div className="paper-box">
          <h3>{t("print.followUpSummary")}</h3>
          <p>
            <strong>{t("print.mastered")}</strong> {stats.passed} {t("print.students2")} <strong>{t("print.needsRemediation")}</strong> {stats.remedial} {t("print.students2")}{" "}
            <strong>{t("print.enrichment2")}</strong> {stats.enrichment} {t("class.students")}
          </p>
          <p>
            <strong>{t("print.weights")}</strong>{" "}
            {kinds
              .filter((kind) => settings.weights[kind] > 0)
              .map((kind) => `${t(`kind.${kind}`)} ${settings.weights[kind]}%`)
              .join(", ")}
          </p>
        </div>
      </div>
      <Scores book={book} />
      <div className="paper-pair">
        <Programme
          book={book}
          status="PERLU_REMEDIAL"
          title={`${t("print.remediationListFinalGrade")} ${settings.kktp})`}
          none={t("print.noStudentsNeedRemediationBasedOnTheir")}
          plan={t("print.followUpLearningObjective")}
          planOf={(grade) => achievement(grade) || t("print.reteachLearningMaterialsBelowKktpAndGive")}
        />
        <Programme
          book={book}
          status="PENGAYAAN"
          title={`${t("print.enrichmentList")} ${settings.enrichmentMin ? t("print.grade3", { score: settings.enrichmentMin }) : ""}`}
          none={t("print.noStudentsQualifyForEnrichmentYet")}
          plan={t("print.enrichmentActivity")}
          planOf={() => t("print.exploreAdvancedQuestionsOrCompleteAnIndependent")}
        />
      </div>
    </Paper>
  );
}

function Ranges({ book }: { book: Book }) {
  const { t } = useI18n();
  return (
    <div className="paper-box">
      <h3>{t("print.finalGradeDistribution")}</h3>
      <table className="paper-table">
        <thead>
          <tr>
            <th scope="col">{t("print.range")}</th>
            <th scope="col">{t("print.category")}</th>
            <th scope="col" className="is-center">
              {t("class.count")}
            </th>
            <th scope="col" className="is-center">
              {t("print.percentage")}
            </th>
          </tr>
        </thead>
        <tbody>
          {distribution(book.grades, book.settings.kktp).map((range) => (
            <tr key={range.from}>
              <td>
                {range.from}–{range.to}
              </td>
              <td>{t(rangeLabel[range.look])}</td>
              <td className="is-center">{range.count}</td>
              <td className="is-center">{range.percent}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Scores({ book }: { book: Book }) {
  const { t, lang } = useI18n();
  const grades = new Map(book.grades.map((grade) => [grade.studentId, grade]));
  return (
    <table className="paper-table">
      <thead>
        <tr>
          <th scope="col" className="is-center">
            {t("class.no")}
          </th>
          <th scope="col">NISN</th>
          <th scope="col">{t("print.studentName")}</th>
          {book.assessments.map((item) => (
            <th key={item.id} scope="col" className="is-center">
              {item.title}
              <small>{t(`kind.${item.kind}`)}</small>
            </th>
          ))}
          <th scope="col" className="is-center">
            {t("print.finalGrade")}
          </th>
          <th scope="col">{t("class.status")}</th>
        </tr>
      </thead>
      <tbody>
        {book.students.map((student) => {
          const grade = grades.get(student.id);
          return (
            <tr key={student.id}>
              <td className="is-center">{student.rollNumber}</td>
              <td>{student.nisn ?? "—"}</td>
              <td>
                {student.name}
                {student.leftOn && t("print.leftOn", { date: dayText(student.leftOn, lang) })}
              </td>
              {book.assessments.map((item) => {
                const cell = grade?.cells[item.id];
                return (
                  <td key={item.id} className="is-center">
                    {cell?.excused ? t("class.excused") : (cell?.rounded ?? "—")}
                  </td>
                );
              })}
              <td className="is-center is-final">
                {grade?.rounded ?? "—"}
                {grade?.rounded != null && grade.missingKinds.length > 0 && "*"}
              </td>
              <td>{grade && t(`gradeStatus.${grade.status}`)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

type ProgrammeProps = { book: Book; status: Grade["status"]; title: string; none: string; plan: string; planOf: (grade: Grade) => ReactNode };

function Programme({ book, status, title, none, plan, planOf }: ProgrammeProps) {
  const { t } = useI18n();
  const students = new Map(book.students.map((student) => [student.id, student]));
  const rows = book.grades.filter((grade) => grade.status === status);
  return (
    <div className="paper-box">
      <h3>{title}</h3>
      {rows.length === 0 ? (
        <p>{none}</p>
      ) : (
        <table className="paper-table">
          <thead>
            <tr>
              <th scope="col">{t("class.no")}</th>
              <th scope="col">{t("print.studentName")}</th>
              <th scope="col" className="is-center">
                {t("print.grade2")}
              </th>
              <th scope="col">{plan}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((grade) => (
              <tr key={grade.studentId}>
                <td className="is-center">{students.get(grade.studentId)?.rollNumber}</td>
                <td>{students.get(grade.studentId)?.name}</td>
                <td className="is-center">{grade.rounded}</td>
                <td>{planOf(grade)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
