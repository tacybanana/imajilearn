"use client";

import { download, SelectField, useAction, useErrorText, useI18n } from "@imajilearn/ui";
import { BookOpenCheckIcon, FileSpreadsheetIcon, FolderCogIcon, PrinterIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useBookChoice, type BookPath, type BookStart } from "../../classwork/book-choice";
import { ClassPage, classYear, Problem, SemesterOptions } from "../../classwork/shell";
import { SubjectManager } from "../../classwork/subjects";
import { semesterOf } from "../../classwork/term";
import { useNotify } from "../../notify";
import { Skeleton } from "../../skeleton";
import { OpenBook } from "./open-book";

export function Gradebook({ start }: { start: BookStart }) {
  const { t } = useI18n();
  const { choices, classrooms, subjects, classroom, subject, semester, path, query, book, setClassId, setSubjectId, setSemester } = useBookChoice(start);
  const [managing, setManaging] = useState(false);

  // The address follows the choice, so a reload or a shared bookmark opens the same book.
  useEffect(() => {
    if (query) window.history.replaceState(null, "", `/nilai?${query}`);
  }, [query]);

  const manage = (look: string) => (
    <button type="button" className={look} onClick={() => setManaging(true)}>
      <FolderCogIcon size={17} aria-hidden />
      {t("class.manageSubjects")}
    </button>
  );

  return (
    <ClassPage title={t("class.classesGrades")} actions={path && book.data && <BookActions path={path} query={query!} />} classroomId={classroom?.id} semester={semester}>
      {!choices.data ? (
        choices.error ? (
          <Problem error={choices.error} retry={choices.reload} />
        ) : (
          <Skeleton kind="schedule-page" label={t("class.loadingGradebook")} />
        )
      ) : !classroom ? (
        <div className="empty">
          <BookOpenCheckIcon size={36} aria-hidden />
          <h2>{t("class.noClassesForTheGradebookYet")}</h2>
          <p>{t("class.createAClassAndAddStudentsBeforeEnteringGrades")}</p>
          <Link className="btn btn-primary" href="/kelas">
            {t("class.openClassAndStudentRoster")}
          </Link>
        </div>
      ) : !subject ? (
        <div className="empty">
          <FolderCogIcon size={36} aria-hidden />
          <h2>{t("class.noSubjectsYet")}</h2>
          <p>{t("class.addASubjectToOpenItsGradebook")}</p>
          {manage("btn btn-primary")}
        </div>
      ) : (
        <>
          <div className="toolbar">
            <SelectField label={t("class.class")} value={classroom.id} onChange={(event) => setClassId(event.target.value)}>
              {classrooms.map((item) => (
                <option key={item.id} value={item.id}>
                  {t("class.class")} {item.name} {t("class.schoolYear")} {classYear(item)}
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
              <SemesterOptions />
            </SelectField>
            {manage("btn btn-plain")}
          </div>
          {book.data && path ? (
            <OpenBook key={query} path={path} start={book.data} />
          ) : book.error ? (
            <Problem error={book.error} retry={book.reload} />
          ) : (
            <Skeleton label={t("class.loadingGradebook")} />
          )}
        </>
      )}
      {managing && <SubjectManager subjects={subjects} onChange={choices.reload} onClose={() => setManaging(false)} />}
    </ClassPage>
  );
}

function BookActions({ path, query }: { path: BookPath; query: string }) {
  const { t } = useI18n();
  const notify = useNotify();
  const errorText = useErrorText();
  const { run, busy } = useAction();
  const save = () =>
    run(() =>
      download(`/api/v1/classrooms/${path.id}/gradebooks/${path.semester}/${path.subjectId}/export`).then(
        () => notify(t("class.gradebookExcelFileDownloaded")),
        (error) => notify(errorText(error), "error"),
      ),
    );
  return (
    <>
      <button type="button" className="btn" disabled={busy} onClick={save}>
        <FileSpreadsheetIcon size={17} aria-hidden />
        {t(busy ? "class.preparing" : "class.downloadExcelXlsx")}
      </button>
      <Link className="btn" href={`/cetak/mini-rapor?${query}`}>
        <PrinterIcon size={17} aria-hidden />
        {t("class.printA4MiniReport")}
      </Link>
      <Link className="btn" href={`/cetak/analisis?${query}`}>
        <PrinterIcon size={17} aria-hidden />
        {t("class.printA4Analysis")}
      </Link>
    </>
  );
}
