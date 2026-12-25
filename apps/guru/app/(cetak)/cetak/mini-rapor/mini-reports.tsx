"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { dayText, SelectField, useI18n, useLoad } from "@imajilearn/ui";
import Link from "next/link";
import { useState } from "react";
import { useAchievement } from "../../../classwork/achievement";
import type { BookStart } from "../../../classwork/book-choice";
import { kinds } from "../../../classwork/cells";
import { classYear, loadClassrooms, Problem, useToday } from "../../../classwork/shell";
import { semesterOf, termOf, type Semester } from "../../../classwork/term";
import { Skeleton } from "../../../skeleton";
import { Paper, PaperSemesters, PrintBar, useTermText } from "../../paper";

type Book = Schemas["Gradebook"];
type Student = Schemas["Student"];
type Recap = Schemas["StudentRecap"];

async function loadReports(id: string, semester: Semester) {
  const [classroom, books, recap] = await Promise.all([
    call(api.GET("/api/v1/classrooms/{id}", { params: { path: { id } } })),
    call(api.GET("/api/v1/classrooms/{id}/gradebooks/{semester}", { params: { path: { id, semester } } })),
    // A printed page leaves the teacher's hands, so only notes marked for sharing are asked for.
    call(api.GET("/api/v1/classrooms/{id}/notes/recap", { params: { path: { id }, query: { semester, shareable: true } } })),
  ]);
  return { classroom, books: books.items, recaps: new Map(recap.items.map((item) => [item.studentId, item])) };
}

export function MiniReports({ start }: { start: BookStart }) {
  const { t } = useI18n();
  const today = useToday();
  const [classId, setClassId] = useState(start.classId);
  const [semester, setSemester] = useState(start.semester ?? termOf(today).semester);
  const [subjectId, setSubjectId] = useState(start.subjectId ?? "");
  const [studentId, setStudentId] = useState("");
  const list = useLoad("classrooms", loadClassrooms);
  const chosen = list.data?.find((item) => item.id === classId) ?? list.data?.[0];
  const state = useLoad(chosen ? `${chosen.id}|${semester}` : null, () => loadReports(chosen!.id, semester));

  const { classroom, books: all = [], recaps } = state.data ?? {};
  const subject = all.find((book) => book.subject.id === subjectId);
  const books = subject ? [subject] : all;
  const active = classroom?.students.filter((student) => !student.leftOn) ?? [];
  const only = classroom?.students.find((student) => student.id === studentId);
  const students = only ? [only] : active;
  const failed = list.error ? list : state.error ? state : undefined;
  const back = new URLSearchParams({ ...(chosen && { kelas: chosen.id }), ...(subject && { mapel: subject.subject.id }), semester: String(semester) });
  return (
    <>
      <PrintBar back={`/nilai?${back}`} backLabel={t("print.backToGradebook")} ready={students.length > 0 && books.length > 0}>
        {chosen && (
          <>
            <SelectField
              label={t("class.class")}
              value={chosen.id}
              onChange={(event) => {
                setClassId(event.target.value);
                setStudentId("");
              }}
            >
              {list.data?.map((item) => (
                <option key={item.id} value={item.id}>
                  {t("class.class")} {item.name} ({classYear(item)})
                </option>
              ))}
            </SelectField>
            <SelectField label={t("class.semester")} value={semester} onChange={(event) => setSemester(semesterOf(event.target.value) ?? 1)}>
              <PaperSemesters />
            </SelectField>
            <SelectField label={t("class.subject")} value={subject?.subject.id ?? ""} onChange={(event) => setSubjectId(event.target.value)}>
              <option value="">{t("print.allSubjectsInTheClass")}</option>
              {all.map((book) => (
                <option key={book.subject.id} value={book.subject.id}>
                  {book.subject.name}
                </option>
              ))}
            </SelectField>
            {classroom && classroom.students.length > 0 && (
              <SelectField label={t("class.student")} value={only?.id ?? ""} onChange={(event) => setStudentId(event.target.value)}>
                <option value="">
                  {t("print.allActiveStudents")}
                  {active.length})
                </option>
                {classroom.students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.rollNumber}. {student.name}
                    {student.leftOn && t("print.left")}
                  </option>
                ))}
              </SelectField>
            )}
          </>
        )}
      </PrintBar>
      {failed?.error ? (
        <Problem error={failed.error} retry={failed.reload} />
      ) : list.data && !chosen ? (
        <Nothing title={t("class.noClassesYet")} text={t("print.createAClassAndEnterGradesBefore")} href="/kelas" action={t("print.openClassList")} />
      ) : !classroom || !recaps ? (
        <div className="print-loading">
          <Skeleton label={t("print.preparingTheMiniReportCard")} />
        </div>
      ) : students.length === 0 ? (
        <Nothing title={t("print.noStudentsInThisClassYet")} href={`/kelas?kelas=${classroom.id}`} action={t("class.addStudents")} />
      ) : books.length === 0 ? (
        <Nothing title={t("print.noGradebookForThisSemesterYet")} href={`/nilai?${back}`} action={t("class.openGradebook")} />
      ) : (
        <div className="papers">
          {students.map((student) => (
            <Report key={student.id} classroom={classroom} semester={semester} student={student} books={books} detailed={Boolean(subject)} recap={recaps.get(student.id)} />
          ))}
        </div>
      )}
    </>
  );
}

export function Nothing({ title, text, href, action }: { title: string; text?: string; href: string; action: string }) {
  return (
    <div className="empty print-empty">
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      <Link className="btn btn-primary" href={href}>
        {action}
      </Link>
    </div>
  );
}

type ReportProps = { classroom: Schemas["Classroom"]; semester: Semester; student: Student; books: Book[]; detailed: boolean; recap?: Recap };

function Report({ classroom, semester, student, books, detailed, recap }: ReportProps) {
  const { t } = useI18n();
  const achievement = useAchievement();
  const termText = useTermText();
  const rows = books.flatMap((book) => {
    const grade = book.grades.find((item) => item.studentId === student.id);
    return grade ? [{ book, grade, provisional: grade.rounded !== null && grade.missingKinds.length > 0 }] : [];
  });
  return (
    <Paper
      title={t("print.provisionalReportCardMiniReportCard")}
      signer={t("print.parentGuardian")}
      facts={[
        [t("print.studentName"), student.name],
        [t("class.class"), `${classroom.name} ${t("print.gradeLevel")} ${classroom.grade})`],
        [t("print.rollNoNisn"), `${student.rollNumber} / ${student.nisn ?? "—"}`],
        [t("print.schoolYear"), termText(classroom.academicYear, semester)],
      ]}
    >
      <table className="paper-table report-table">
        <thead>
          <tr>
            <th scope="col" className="is-center">
              {t("class.no")}
            </th>
            <th scope="col">{t("print.subject2")}</th>
            <th scope="col" className="is-center">
              {t("print.finalGrade")}
            </th>
            <th scope="col">{t("print.statusKktp")}</th>
            <th scope="col">{t("print.achievementDescription")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ book, grade, provisional }, index) => (
            <tr key={book.subject.id}>
              <td className="is-center">{index + 1}</td>
              <td>
                <strong>{book.subject.name}</strong>
                <small>KKTP: {book.settings.kktp}</small>
                <small>
                  {grade.kinds
                    .filter((entry) => entry.weight > 0 && entry.average !== null)
                    .map((entry) => `${t(`kind.${entry.kind}`)}: ${entry.average}`)
                    .join(" · ")}
                </small>
              </td>
              <td className="is-center is-grade">
                {grade.rounded ?? "—"}
                {provisional && "*"}
              </td>
              <td>{t(`gradeStatus.${grade.status}`)}</td>
              <td>{achievement(grade) || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {detailed && rows[0] && <Averages book={rows[0].book} grade={rows[0].grade} />}
      {recap && <Character recap={recap} />}
      {rows.some((row) => row.provisional) && <p className="paper-note">{t("print.provisionalGradeSomeWeightedAssessmentComponentsAre")}</p>}
    </Paper>
  );
}

function Averages({ book, grade }: { book: Book; grade: Schemas["StudentGrade"] }) {
  const { t } = useI18n();
  return (
    <div className="paper-box">
      <h3>
        {t("print.averageByAssessmentType")}
        {book.subject.name})
      </h3>
      <table className="paper-table">
        <thead>
          <tr>
            {kinds.map((kind) => (
              <th key={kind} scope="col" className="is-center">
                {t(`kind.${kind}`)} ({book.settings.weights[kind]}%)
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {kinds.map((kind) => (
              <td key={kind} className="is-center">
                {grade.kinds.find((entry) => entry.kind === kind)?.average ?? "—"}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Character({ recap: { p5, recent } }: { recap: Recap }) {
  const { t, lang } = useI18n();
  if (p5.length === 0 && recent.length === 0) return null;
  return (
    <div className="paper-box">
      <h3>{t("print.characterDevelopmentP5")}</h3>
      {p5.length > 0 && (
        <table className="paper-table character-table">
          <thead>
            <tr>
              <th scope="col">{t("print.pancasilaStudentProfileDimension")}</th>
              <th scope="col" className="is-center">
                {t("print.rating")}
              </th>
              <th scope="col">{t("print.notes")}</th>
            </tr>
          </thead>
          <tbody>
            {p5.map((item) => (
              <tr key={item.dimension}>
                <td>{t(`p5Dimension.${item.dimension}`)}</td>
                <td className="is-center">
                  <strong>{item.level}</strong>
                </td>
                <td>{t(`p5Level.${item.level}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {recent.length > 0 && (
        <ul className="paper-notes">
          {recent.map((note) => (
            <li key={note.id}>
              <strong>{t(`noteCategory.${note.category}`)}</strong> ({dayText(note.day, lang)}): {note.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
