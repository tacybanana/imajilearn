"use client";

import { api, ApiError, call } from "@imajilearn/api-client";
import { asApiError, useAccount, useErrorText, useI18n } from "@imajilearn/ui";
import { PlusIcon, RefreshCwIcon, SaveIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { BookPath } from "../../classwork/book-choice";
import { cellProblem, changedOnly, columnOf, readDrafts, settingsDraft, settingsOf, writeDrafts, type Assessment, type Book, type Drafts } from "../../classwork/cells";
import { useNotify } from "../../notify";
import { AssessmentDialog, Calculation, DeleteAssessment, DescriptionDialog } from "./book-dialogs";
import { FollowUp } from "./follow-up";
import { Matrix } from "./matrix";
import { SettingsPanel } from "./settings-panel";

export type OpenDialog = { kind: "assessment"; assessment?: Assessment } | { kind: "delete"; assessment: Assessment } | { kind: "description" | "calculation"; studentId: string };

const assessmentLimit = 60;
const bookUrl = "/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}" as const;

/** Grades for scores and settings that are not saved yet. The server computes them, so there is one formula. */
function usePreview(path: BookPath, book: Book, body: string | null) {
  const [preview, setPreview] = useState<{ base: Book; book: Book }>();
  const { id, subjectId, semester } = path;
  useEffect(() => {
    if (body === null) return;
    let live = true;
    const timer = setTimeout(() => {
      call(api.POST(`${bookUrl}/preview`, { params: { path: { id, subjectId, semester } }, body: JSON.parse(body) })).then(
        (next) => live && setPreview({ base: book, book: next }),
        // The typed scores stay on screen, and saving them reports what is wrong.
        () => {},
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [id, subjectId, semester, book, body]);
  return body !== null && preview?.base === book ? preview.book : book;
}

export function OpenBook({ path, start }: { path: BookPath; start: Book }) {
  const { t } = useI18n();
  const { me } = useAccount();
  const notify = useNotify();
  const errorText = useErrorText();
  const storageKey = `imajilearn-grades:${me.id}:${path.id}:${path.subjectId}:${path.semester}`;
  const [book, setBook] = useState(start);
  const [drafts, setDrafts] = useState<Drafts>(() => changedOnly(start, readDrafts(storageKey)));
  const [settings, setSettings] = useState(() => settingsDraft(start.settings));
  const [saving, setSaving] = useState<string>();
  const [stale, setStale] = useState<string>();
  const [dialog, setDialog] = useState<OpenDialog>();

  const restored = useRef(Object.keys(drafts).length > 0);
  useEffect(() => {
    if (restored.current) notify(t("class.unsavedGradesWereRestoredFromYourDraft"));
    restored.current = false;
  }, [notify, t]);
  useEffect(() => writeDrafts(storageKey, drafts), [storageKey, drafts]);

  const typed = settingsOf(settings);
  const trying = typed && JSON.stringify(settingsDraft(typed)) !== JSON.stringify(settingsDraft(book.settings)) ? typed : undefined;
  const dirty = book.assessments.filter(({ id }) => drafts[id]);
  const view = usePreview(
    path,
    book,
    dirty.length || trying ? JSON.stringify({ drafts: dirty.map((item) => ({ assessmentId: item.id, scores: columnOf(book, drafts, item) })), settings: trying }) : null,
  );

  /** Takes the book the server returned. Scores that are still being typed stay. */
  const accept = (next: Book, keep = drafts) => {
    setBook(next);
    setDrafts(changedOnly(next, keep));
  };
  const reload = async (keep: boolean) => {
    try {
      const next = await call(api.GET(bookUrl, { params: { path } }));
      setStale(undefined);
      accept(next, keep ? drafts : {});
      if (!keep) setSettings(settingsDraft(next.settings));
    } catch (error) {
      notify(errorText(asApiError(error)), "error");
    }
  };

  /** Saves columns one after the other and stops at the first that fails. */
  const save = async (columns: Assessment[]) => {
    let left = drafts;
    for (const item of columns) {
      if (Object.values(left[item.id] ?? {}).some((cell) => cellProblem(cell, item.maxScore))) {
        notify(t("class.checkTheInvalidScoresIn", { title: item.title }), "error");
        return;
      }
      setSaving(item.id);
      try {
        const next = await call(
          api.PUT(`${bookUrl}/assessments/{assessmentId}/scores`, {
            params: { path: { ...path, assessmentId: item.id } },
            body: { version: item.version, scores: columnOf(book, left, item) },
          }),
        );
        left = changedOnly(next, left);
        setBook(next);
        setDrafts(left);
        notify(t("class.gradesForSaved", { title: item.title }));
      } catch (caught) {
        const error = asApiError(caught);
        if (error.code === "VERSION_CONFLICT") setStale(t("class.changedElsewhereYourDraftIsStillAvailableReloadTheLates", { title: item.title }));
        notify(errorText(error), "error");
        return;
      } finally {
        setSaving(undefined);
      }
    }
  };

  const saveSettings = async () => {
    if (!typed) return;
    try {
      const next = await call(api.PUT(`${bookUrl}/settings`, { params: { path }, body: { ...typed, version: book.version } }));
      accept(next);
      setSettings(settingsDraft(next.settings));
      notify(t("class.weightsAndKktpSaved"));
    } catch (error) {
      if (error instanceof ApiError && error.code === "VERSION_CONFLICT") setStale(t("class.settingsOrDataChangedElsewhereReloadTheGradebookBeforeS"));
      throw error;
    }
  };

  const close = () => setDialog(undefined);
  const saved = (next: Book, message: string, tone?: "delete") => {
    accept(next);
    close();
    notify(message, tone);
  };
  const student = dialog && "studentId" in dialog ? book.students.find((item) => item.id === dialog.studentId) : undefined;
  const grade = student && view.grades.find((item) => item.studentId === student.id);

  return (
    <>
      {stale && (
        <div className="banner" role="alert">
          <span>{stale}</span>
          <div className="button-row">
            <button type="button" className="btn" onClick={() => reload(true)}>
              <RefreshCwIcon size={15} aria-hidden />
              {t("class.reloadLatestVersionAndKeepDraft")}
            </button>
            <button type="button" className="btn btn-plain" onClick={() => reload(false)}>
              {t("class.reloadAndDiscardDraft")}
            </button>
          </div>
        </div>
      )}
      <SettingsPanel draft={settings} active={view.settings} untouched={book.version === 0} onChange={setSettings} onSave={saveSettings} />

      <div className="sheet-bar">
        <div className="sheet-bar-group">
          <h2>
            {t("class.gradebook")} {book.subject.name} {t("class.dotClass")} {book.classroom.name}
          </h2>
          <span className="pill is-empty num">{t("class.columnCount", { count: book.assessments.length, limit: assessmentLimit })}</span>
        </div>
        <div className="sheet-bar-group">
          {dirty.length > 0 && (
            <button type="button" className="btn btn-primary" disabled={Boolean(saving)} onClick={() => save(dirty)}>
              <SaveIcon size={16} aria-hidden />
              {t("class.saveColumns", { count: dirty.length })}
            </button>
          )}
          <button type="button" className="btn" disabled={book.assessments.length >= assessmentLimit} onClick={() => setDialog({ kind: "assessment" })}>
            <PlusIcon size={17} aria-hidden />
            {t("class.addAssessmentColumn")}
          </button>
        </div>
      </div>

      {book.students.length === 0 ? (
        <div className="empty">
          <h3>{t("class.hasNoStudents", { name: book.classroom.name })}</h3>
          <p>{t("class.addStudentsInTheClassAndStudentRosterFirst")}</p>
          <Link className="btn btn-primary" href={`/kelas?kelas=${book.classroom.id}`}>
            {t("class.manageStudentsInThisClass")}
          </Link>
        </div>
      ) : (
        <Matrix
          book={book}
          view={view}
          drafts={drafts}
          saving={saving}
          onEdit={(assessmentId, studentId, cell) => setDrafts(changedOnly(book, { ...drafts, [assessmentId]: { ...drafts[assessmentId], [studentId]: cell } }))}
          onSave={(assessment) => save([assessment])}
          onOpen={setDialog}
        />
      )}
      <FollowUp view={view} semester={path.semester} />

      {dialog?.kind === "assessment" && <AssessmentDialog path={path} book={book} assessment={dialog.assessment} onClose={close} onSaved={saved} />}
      {dialog?.kind === "delete" && <DeleteAssessment path={path} assessment={dialog.assessment} onClose={close} onSaved={saved} />}
      {dialog?.kind === "description" && student && grade && <DescriptionDialog path={path} student={student} grade={grade} onClose={close} onSaved={saved} />}
      {dialog?.kind === "calculation" && student && grade && <Calculation student={student} grade={grade} onClose={close} />}
    </>
  );
}
