"use client";

import { categories, dimensions, levels, noteBody, noteLimit, noteProblem, withCategory, type NoteDraft } from "@guru/classwork/notes";
import { Problem, useToday } from "@guru/classwork/shell";
import { useNotify } from "@guru/notify";
import { Skeleton } from "@guru/skeleton";
import { api, call, type Schemas } from "@imajilearn/api-client";
import { dayText, ErrorNotice, SelectField, TextArea, TextField, useAction, useI18n, useLoad } from "@imajilearn/ui";
import Link from "next/link";
import { useState } from "react";
import { PageTitle } from "../../shell";
import { ClassChoice } from "../class-choice";

export function QuickNotes() {
  const { t } = useI18n();
  return (
    <>
      <PageTitle title={t("pwa.quickNotes")} />
      <ClassChoice>{(classroom) => <NoteEntry key={classroom.id} classroomId={classroom.id} />}</ClassChoice>
    </>
  );
}

function NoteEntry({ classroomId }: { classroomId: string }) {
  const { t } = useI18n();
  const notify = useNotify();
  const today = useToday();
  const path = { id: classroomId };
  const { data, error: loadError, reload } = useLoad(classroomId, () => call(api.GET("/api/v1/classrooms/{id}", { params: { path } })));
  const { run, busy, error } = useAction();
  // The number changes with every saved note, so a retry never stores one twice.
  const [id, setId] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState<NoteDraft>({ studentId: "", day: today, category: "POSITIF", dimension: "", level: "", text: "", shareable: true, shareChosen: false });
  const [problem, setProblem] = useState<string>();
  const change = (next: NoteDraft) => {
    setDraft(next);
    setProblem(undefined);
  };
  if (!data) return loadError ? <Problem error={loadError} retry={reload} /> : <Skeleton label={t("pwa.loadingStudents")} />;
  const students = data.students.filter((student) => !student.leftOn);
  if (students.length === 0) {
    return (
      <p className="info-note">
        {t("pwa.noActiveStudents")} <Link href="/kelas">{t("pwa.classesAndGrades")}</Link>
      </p>
    );
  }
  const save = () => {
    const wrong = noteProblem(draft);
    if (wrong) return setProblem(wrong);
    void run(async () => {
      await call(api.POST("/api/v1/classrooms/{id}/notes", { params: { path }, body: { ...noteBody(draft), id, studentId: draft.studentId } }));
      notify(t("pwa.noteSaved"));
      setId(crypto.randomUUID());
      // Student, day and category stay, because notes after a lesson often come in a row.
      setDraft({ ...draft, text: "", dimension: "", level: "" });
    });
  };
  return (
    <>
      <form
        className="class-part"
        aria-labelledby="note-title"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <h3 id="note-title">{t("pwa.newNote")}</h3>
        <SelectField label={t("pwa.student")} value={draft.studentId} disabled={busy} onChange={(event) => change({ ...draft, studentId: event.target.value })}>
          <option value="">{t("pwa.chooseStudent")}</option>
          {students.map((student) => (
            <option key={student.id} value={student.id}>
              {student.rollNumber}. {student.name}
            </option>
          ))}
        </SelectField>
        <div className="choices" role="group" aria-label={t("pwa.noteCategory")}>
          {categories.map((category) => (
            <button key={category} type="button" aria-pressed={draft.category === category} disabled={busy} onClick={() => change(withCategory(draft, category))}>
              {t(`noteCategory.${category}`)}
            </button>
          ))}
        </div>
        {draft.category === "P5" && (
          <>
            <SelectField
              label={t("pwa.p5Dimension")}
              value={draft.dimension}
              disabled={busy}
              onChange={(event) => change({ ...draft, dimension: event.target.value as NoteDraft["dimension"] })}
            >
              <option value="">{t("pwa.chooseDimension")}</option>
              {dimensions.map((dimension) => (
                <option key={dimension} value={dimension}>
                  {t(`p5Dimension.${dimension}`)}
                </option>
              ))}
            </SelectField>
            <SelectField label={t("pwa.rating")} value={draft.level} disabled={busy} onChange={(event) => change({ ...draft, level: event.target.value as NoteDraft["level"] })}>
              <option value="">{t("pwa.chooseRating")}</option>
              {levels.map((level) => (
                <option key={level} value={level}>
                  {level} · {t(`p5Level.${level}`)}
                </option>
              ))}
            </SelectField>
          </>
        )}
        <TextField
          label={t("pwa.date")}
          type="date"
          max={today}
          value={draft.day}
          disabled={busy}
          onChange={(event) => event.target.value && change({ ...draft, day: event.target.value })}
        />
        <TextArea
          label={t("pwa.noteContent")}
          rows={4}
          maxLength={noteLimit}
          placeholder={t("pwa.notePlaceholder")}
          value={draft.text}
          disabled={busy}
          hint={`${draft.text.length}/${noteLimit}`}
          onChange={(event) => change({ ...draft, text: event.target.value })}
        />
        <label className="check">
          <input type="checkbox" checked={draft.shareable} disabled={busy} onChange={(event) => change({ ...draft, shareable: event.target.checked, shareChosen: true })} />
          <span>
            {t("pwa.shareNote")}
            <small>{t(draft.category === "PERLU_BIMBINGAN" ? "pwa.guidancePrivate" : "pwa.privateNoteHelp")}</small>
          </span>
        </label>
        {problem && (
          <p className="field-error" role="alert">
            {t(problem)}
          </p>
        )}
        <ErrorNotice error={error} />
        <button className="btn btn-primary btn-block" disabled={busy}>
          {t(busy ? "pwa.saving" : "pwa.saveNote")}
        </button>
      </form>
      {draft.studentId && <RecentNotes key={`${draft.studentId}|${id}`} classroomId={classroomId} studentId={draft.studentId} />}
    </>
  );
}

function RecentNotes({ classroomId, studentId }: { classroomId: string; studentId: string }) {
  const { t, lang } = useI18n();
  const params = { path: { id: classroomId }, query: { studentId } };
  const { data, error, reload } = useLoad(studentId, () => call(api.GET("/api/v1/classrooms/{id}/notes", { params })));
  const label = (note: Schemas["Note"]) => `${t(`noteCategory.${note.category}`)}${note.level ? ` · ${note.level}` : ""}`;
  return (
    <section className="class-part" aria-labelledby="recent-title">
      <h3 id="recent-title">{t("pwa.studentRecentNotes")}</h3>
      {!data ? (
        error ? (
          <Problem error={error} retry={reload} />
        ) : (
          <Skeleton label={t("pwa.loadingNotes")} />
        )
      ) : data.items.length === 0 ? (
        <p className="info-note">{t("pwa.noStudentNotes")}</p>
      ) : (
        <ul className="recent-notes">
          {data.items.slice(0, 5).map((note) => (
            <li key={note.id}>
              <span>
                <strong>{label(note)}</strong>
                <span>
                  {dayText(note.day, lang)}
                  {!note.shareable && t("pwa.sharedPrivate")}
                </span>
              </span>
              <p>{note.text}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="info-note">{t("pwa.editNotesHelp")}</p>
    </section>
  );
}
