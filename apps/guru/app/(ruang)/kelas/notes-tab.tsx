"use client";

import { api, ApiError, call, type Schemas } from "@imajilearn/api-client";
import { dayText, ErrorNotice, SelectField, TextArea, TextField, useAction, useI18n, useLoad } from "@imajilearn/ui";
import { useId, useState, type FormEvent } from "react";
import { categories, dimensions, levels, type Category, type Dimension, type Level } from "../../classwork/notes";
import { Problem, useToday } from "../../classwork/shell";
import { AskDelete, useNotify } from "../../notify";
import { Skeleton } from "../../skeleton";

type Detail = Schemas["ClassroomDetail"];
type Note = Schemas["Note"];
type Filter = { studentId: string; category: Category | ""; dimension: Dimension | "" };

const textLimit = 400;

/** Observations about one student, and how far each P5 dimension has come. */
export function NotesTab({ classroom }: { classroom: Detail }) {
  const { t } = useI18n();
  const { students } = classroom;
  const active = students.filter((student) => !student.leftOn);
  const nameOf = (id: string) => {
    const student = students.find((item) => item.id === id);
    return student ? `${student.rollNumber}. ${student.name}` : t("class.student");
  };
  const title = useId();
  const [filter, setFilter] = useState<Filter>({ studentId: "", category: "", dimension: "" });
  const [editing, setEditing] = useState<{ note?: Note }>();
  const [removing, setRemoving] = useState<Note>();
  const { studentId, category, dimension } = filter;
  const path = { id: classroom.id };
  const query = { studentId: studentId || undefined, category: category || undefined, dimension: dimension || undefined };
  const list = useLoad(`${classroom.id}|${studentId}|${category}|${dimension}`, () => call(api.GET("/api/v1/classrooms/{id}/notes", { params: { path, query } })));
  const recap = useLoad(studentId || null, () => call(api.GET("/api/v1/classrooms/{id}/notes/recap", { params: { path, query: { studentId } } })));
  const reload = () => {
    list.reload();
    recap.reload();
  };
  return (
    <div className="tab-panel">
      <section className="session-part" aria-labelledby={title}>
        <div className="session-part-head">
          <h3 id={title}>{t("class.notesP5")}</h3>
          <button type="button" className="btn btn-primary" disabled={active.length === 0 || Boolean(editing)} onClick={() => setEditing({})}>
            {t("class.addNote")}
          </button>
        </div>
        {active.length === 0 && <p className="info-note">{t("class.noActiveStudentsYetAddStudentsFrom")}</p>}
        <div className="filters">
          <SelectField label={t("class.student")} value={studentId} onChange={(event) => setFilter({ ...filter, studentId: event.target.value })}>
            <option value="">{t("class.allStudents")}</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {nameOf(student.id)}
                {student.leftOn && t("class.leftSuffix")}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={t("class.category")}
            value={category}
            onChange={(event) => setFilter({ studentId, category: event.target.value as Category, dimension: event.target.value === "P5" ? dimension : "" })}
          >
            <option value="">{t("class.allCategories")}</option>
            <CategoryOptions />
          </SelectField>
          <SelectField
            label={t("class.p5Dimension")}
            value={dimension}
            onChange={(event) => setFilter({ studentId, category: event.target.value ? "P5" : category, dimension: event.target.value as Dimension })}
          >
            <option value="">{t("class.allDimensions")}</option>
            <DimensionOptions />
          </SelectField>
        </div>
      </section>
      {studentId && (recap.data || recap.error) && <Progress title={nameOf(studentId)} p5={recap.data?.items[0]?.p5} failed={!recap.data} />}
      {editing && (
        <NoteForm
          key={editing.note?.id ?? "new"}
          classroom={classroom}
          note={editing.note}
          studentId={active.some((student) => student.id === studentId) ? studentId : ""}
          nameOf={nameOf}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            reload();
          }}
        />
      )}
      <NoteList
        list={list}
        filtered={Boolean(studentId || category || dimension)}
        nameOf={nameOf}
        locked={Boolean(editing)}
        onEdit={(note) => setEditing({ note })}
        onDelete={setRemoving}
      />
      {removing && <DeleteNote classroomId={classroom.id} note={removing} name={nameOf(removing.studentId)} onClose={() => setRemoving(undefined)} onDeleted={reload} />}
    </div>
  );
}

function CategoryOptions() {
  const { t } = useI18n();
  return categories.map((item) => (
    <option key={item} value={item}>
      {t(`noteCategory.${item}`)}
    </option>
  ));
}

function DimensionOptions() {
  const { t } = useI18n();
  return dimensions.map((item) => (
    <option key={item} value={item}>
      {t(`p5Dimension.${item}`)}
    </option>
  ));
}

function Progress({ title, p5, failed }: { title: string; p5?: Schemas["P5Progress"][]; failed: boolean }) {
  const { t, lang } = useI18n();
  const id = useId();
  return (
    <section className="session-part" aria-labelledby={id}>
      <h3 id={id}>
        {t("class.p5Progress")} {title}
      </h3>
      {failed ? (
        <p className="field-error" role="alert">
          {t("class.couldntLoadTheP5Summary")}
        </p>
      ) : p5?.length ? (
        <ul className="p5-list">
          {p5.map((item) => (
            <li key={item.dimension} className="p5-card">
              <span className="p5-level" data-level={item.level}>
                {item.level}
              </span>
              <span>
                <strong>{t(`p5Dimension.${item.dimension}`)}</strong>
                <small>
                  {t(`p5Level.${item.level}`)} · {dayText(item.day, lang)}
                </small>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="info-note">{t("class.noP5NotesForThisStudentYet")}</p>
      )}
    </section>
  );
}

type Draft = { studentId: string; day: string; category: Category; dimension: Dimension | ""; level: Level | ""; text: string; shareable: boolean; shareChosen: boolean };

const draftOf = (note: Note): Draft => ({ ...note, dimension: note.dimension ?? "", level: note.level ?? "", shareChosen: true });

/** Guidance notes always start private. For the others the box keeps what the teacher chose. */
const withCategory = (draft: Draft, category: Category): Draft =>
  category === "PERLU_BIMBINGAN" ? { ...draft, category, shareable: false, shareChosen: false } : { ...draft, category, shareable: draft.shareChosen ? draft.shareable : true };

function problemOf({ studentId, category, dimension, level, text }: Draft) {
  if (!studentId) return "noteValidation.student";
  if (category === "P5" && !(dimension && level)) return "noteValidation.p5";
  return text.trim() ? undefined : "noteValidation.text";
}

type FormProps = { classroom: Detail; note?: Note; studentId: string; nameOf: (id: string) => string; onClose: () => void; onSaved: () => void };

function NoteForm({ classroom, note, studentId, nameOf, onClose, onSaved }: FormProps) {
  const { t } = useI18n();
  const notify = useNotify();
  const today = useToday();
  const title = useId();
  const { run, busy, error } = useAction();
  // The note keeps its ID when a failed request is sent again, so it is never stored twice.
  const [newId] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState<Draft>(() =>
    note ? draftOf(note) : { studentId, day: today, category: "POSITIF", dimension: "", level: "", text: "", shareable: true, shareChosen: false },
  );
  const [problem, setProblem] = useState<string>();
  const [version, setVersion] = useState(note?.version ?? 0);
  const [newer, setNewer] = useState<Note>();
  const change = (patch: Partial<Draft>) => {
    setDraft({ ...draft, ...patch });
    setProblem(undefined);
  };
  const latest = async () => {
    const { items } = await call(api.GET("/api/v1/classrooms/{id}/notes", { params: { path: { id: classroom.id }, query: { studentId: draft.studentId } } }));
    return items.find((item) => item.id === note?.id);
  };
  const save = (at: number) => {
    const wrong = problemOf(draft);
    if (wrong) return setProblem(wrong);
    const p5 = draft.category === "P5";
    const body = {
      day: draft.day,
      category: draft.category,
      dimension: p5 ? draft.dimension || null : null,
      level: p5 ? draft.level || null : null,
      text: draft.text.trim(),
      shareable: draft.shareable,
    };
    void run(async () => {
      if (!note) {
        await call(api.POST("/api/v1/classrooms/{id}/notes", { params: { path: { id: classroom.id } }, body: { ...body, id: newId, studentId: draft.studentId } }));
      } else {
        const path = { id: classroom.id, noteId: note.id };
        try {
          await call(api.PUT("/api/v1/classrooms/{id}/notes/{noteId}", { params: { path }, body: { ...body, version: at } }));
        } catch (caught) {
          const changed = caught instanceof ApiError && caught.code === "VERSION_CONFLICT" ? await latest() : undefined;
          if (!changed) throw caught;
          return setNewer(changed);
        }
      }
      notify(t(note ? "class.noteUpdated" : "class.noteSaved"));
      onSaved();
    });
  };
  return (
    <form
      className="session-part"
      aria-labelledby={title}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        save(version);
      }}
    >
      <h3 id={title}>{t(note ? "class.editNote" : "class.newNote")}</h3>
      <div className="filters">
        {note ? (
          <TextField label={t("class.student")} value={nameOf(note.studentId)} readOnly />
        ) : (
          <SelectField label={t("class.student")} value={draft.studentId} disabled={busy} onChange={(event) => change({ studentId: event.target.value })}>
            <option value="">{t("class.chooseAStudent")}</option>
            {classroom.students
              .filter((student) => !student.leftOn)
              .map((student) => (
                <option key={student.id} value={student.id}>
                  {nameOf(student.id)}
                </option>
              ))}
          </SelectField>
        )}
        <TextField label={t("class.date")} type="date" required max={today} value={draft.day} disabled={busy} onChange={(event) => change({ day: event.target.value })} />
        <SelectField label={t("class.category")} value={draft.category} disabled={busy} onChange={(event) => change(withCategory(draft, event.target.value as Category))}>
          <CategoryOptions />
        </SelectField>
      </div>
      {draft.category === "P5" && (
        <div className="filters">
          <SelectField label={t("class.p5Dimension")} value={draft.dimension} disabled={busy} onChange={(event) => change({ dimension: event.target.value as Dimension })}>
            <option value="">{t("class.chooseADimension")}</option>
            <DimensionOptions />
          </SelectField>
          <SelectField label={t("class.rating")} value={draft.level} disabled={busy} onChange={(event) => change({ level: event.target.value as Level })}>
            <option value="">{t("class.chooseARating")}</option>
            {levels.map((level) => (
              <option key={level} value={level}>
                {level} · {t(`p5Level.${level}`)}
              </option>
            ))}
          </SelectField>
        </div>
      )}
      <div>
        <TextArea
          label={t("class.noteText")}
          maxLength={textLimit}
          value={draft.text}
          disabled={busy}
          placeholder={t("class.whatDidYouObserveKeepItBrief")}
          onChange={(event) => change({ text: event.target.value })}
        />
        <p className="note-count" aria-live="polite">
          {draft.text.length}/{textLimit}
        </p>
      </div>
      <label className="check">
        <input type="checkbox" checked={draft.shareable} disabled={busy} onChange={(event) => change({ shareable: event.target.checked, shareChosen: true })} />
        <span>
          {t("class.includeInTheMiniReportCardAnd")}
          <br />
          <small>{t(draft.category === "PERLU_BIMBINGAN" ? "class.guidanceNotesArePrivateByDefaultSelect" : "class.leaveUncheckedToKeepTheNoteVisible")}</small>
        </span>
      </label>
      {newer && (
        <section className="conflict" role="alert" aria-label={t("class.compareVersions")}>
          <h3>{t("class.thisNoteWasChangedOnAnotherDevice2")}</h3>
          <p>
            {t("class.savedVersion")} {newer.text}
          </p>
          <div className="session-actions">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => {
                setDraft(draftOf(newer));
                setVersion(newer.version);
                setNewer(undefined);
              }}
            >
              {t("class.useSavedVersion")}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => {
                setVersion(newer.version);
                setNewer(undefined);
                save(newer.version);
              }}
            >
              {t("class.replaceWithMyVersion")}
            </button>
          </div>
        </section>
      )}
      {problem ? (
        <p className="field-error" role="alert">
          {t(problem)}
        </p>
      ) : (
        <ErrorNotice error={error} />
      )}
      <div className="session-actions">
        <button type="button" className="btn" disabled={busy} onClick={onClose}>
          {t("cancel")}
        </button>
        <button className="btn btn-primary" disabled={busy || Boolean(newer)}>
          {t(busy ? "class.saving" : "class.saveNote")}
        </button>
      </div>
    </form>
  );
}

type ListProps = {
  list: ReturnType<typeof useLoad<Schemas["NoteList"]>>;
  filtered: boolean;
  nameOf: (id: string) => string;
  locked: boolean;
  onEdit: (note: Note) => void;
  onDelete: (note: Note) => void;
};

function NoteList({ list, filtered, nameOf, locked, onEdit, onDelete }: ListProps) {
  const { t, lang } = useI18n();
  const title = useId();
  const { data, error, reload } = list;
  const items = data?.items ?? [];
  return (
    <section className="session-part" aria-labelledby={title}>
      <h3 id={title}>
        {t("class.notes")}
        {data && ` (${data.total})`}
      </h3>
      {!data && !error && <Skeleton label={t("class.loadingNotes")} />}
      {!data && error && <Problem error={error} retry={reload} />}
      {data && items.length === 0 && (
        <p className="info-note">
          {t("class.noNotesYet")}
          {filtered && t("class.forTheseFilters")}.
        </p>
      )}
      {items.length > 0 && (
        <ul className="journal-list">
          {items.map((note) => (
            <li key={note.id} className="journal-item">
              <header>
                <h3>{nameOf(note.studentId)}</h3>
                <span className="journal-meta">{dayText(note.day, lang)}</span>
              </header>
              <div className="journal-meta">
                <span className="tag" data-category={note.category}>
                  {t(`noteCategory.${note.category}`)}
                </span>
                {note.category === "P5" && (
                  <span>
                    {t(`p5Dimension.${note.dimension}`)} · {note.level}
                  </span>
                )}
                <span className="tag" data-private={!note.shareable}>
                  {t(note.shareable ? "class.visibleOnTheMiniReportCard" : "class.private")}
                </span>
              </div>
              <p>{note.text}</p>
              <div className="journal-actions">
                <button type="button" className="btn" disabled={locked} onClick={() => onEdit(note)}>
                  {t("class.edit")}
                </button>
                <button type="button" className="btn btn-danger" disabled={locked} onClick={() => onDelete(note)}>
                  {t("class.delete")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && data.total > items.length && (
        <p className="info-note">
          {t("class.showing")} {items.length} {t("class.mostRecentNotesOutOf")} {data.total}
          {t("class.chooseAStudentOrCategoryToNarrow")}
        </p>
      )}
    </section>
  );
}

function DeleteNote({ classroomId, note, name, onClose, onDeleted }: { classroomId: string; note: Note; name: string; onClose: () => void; onDeleted: () => void }) {
  const { t, lang } = useI18n();
  const notify = useNotify();
  const remove = async () => {
    await call(api.DELETE("/api/v1/classrooms/{id}/notes/{noteId}", { params: { path: { id: classroomId, noteId: note.id }, query: { version: note.version } } }));
    notify(t("class.noteDeleted"), "delete");
    onDeleted();
  };
  return (
    <AskDelete
      title={t("class.deleteThisNote")}
      body={
        <p>
          {name} · {dayText(note.day, lang)}: “{note.text.length > 120 ? `${note.text.slice(0, 120)}…` : note.text}
          {t("class.deletedNotesCantBeRestored")}
        </p>
      }
      action={t("class.deleteNote")}
      onConfirm={remove}
      onClose={onClose}
    />
  );
}
