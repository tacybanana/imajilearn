"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Notice, Ready, SelectField, TextField, text, useAction, useLoad } from "@imajilearn/ui";
import { clock, lessonTime, termLabel, weekdays, zones } from "@imajilearn/ui/official";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useSchool } from "../school-frame";
import { useTeachers, type Teacher } from "../teachers";

type Draft = Schemas["TimetableDraft"];
type Lesson = Pick<Schemas["Lesson"], "classId" | "teacherId" | "weekday" | "start" | "end" | "subject" | "room">;
type School = Schemas["School"];
type Option = { id: string; name: string };

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const blank: Lesson = { classId: "", teacherId: "", weekday: 1, start: 420, end: 455, subject: "", room: "" };

function LessonForm({
  lesson,
  classes,
  teachers,
  onSave,
  onClose,
}: {
  lesson: Lesson;
  classes: Option[];
  teachers: Option[];
  onSave: (lesson: Lesson) => void;
  onClose: () => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onSave({
      classId: text(data, "classId"),
      teacherId: text(data, "teacherId"),
      weekday: Number(text(data, "weekday")),
      start: minutes(text(data, "start")),
      end: minutes(text(data, "end")),
      subject: text(data, "subject"),
      room: text(data, "room"),
    });
  };
  const known = (list: Option[], id: string) => (list.some((item) => item.id === id) ? id : "");
  return (
    <form className="card stack" onSubmit={submit}>
      <div className="columns">
        <SelectField label="Kelas" name="classId" defaultValue={known(classes, lesson.classId)} required>
          <option value="">Pilih kelas</option>
          {classes.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Guru" name="teacherId" defaultValue={known(teachers, lesson.teacherId)} required>
          <option value="">Pilih guru</option>
          {teachers.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        <TextField label="Mata pelajaran" name="subject" defaultValue={lesson.subject} maxLength={100} required />
        <TextField label="Ruang (opsional)" name="room" defaultValue={lesson.room} maxLength={60} />
        <SelectField label="Hari" name="weekday" defaultValue={lesson.weekday}>
          {weekdays.map((name, index) => (
            <option key={name} value={index}>
              {name}
            </option>
          ))}
        </SelectField>
        <TextField label="Mulai" name="start" type="time" defaultValue={clock(lesson.start)} required />
        <TextField label="Selesai" name="end" type="time" defaultValue={clock(lesson.end)} required />
      </div>
      <div className="row">
        <button className="btn btn-primary">Masukkan ke draf</button>
        <button type="button" className="btn" onClick={onClose}>
          Batal
        </button>
      </div>
    </form>
  );
}

type Row = Lesson & { className: string; teacherName: string };

function LessonTable({ rows, busy, onEdit, onRemove }: { rows: Row[]; busy?: boolean; onEdit?: (index: number) => void; onRemove?: (index: number) => void }) {
  if (rows.length === 0) return <p className="muted">Belum ada pelajaran.</p>;
  return (
    <div className="table-frame" role="region" aria-label="Daftar pelajaran" tabIndex={0}>
      <table className="table">
        <thead>
          <tr>
            {["Hari dan jam", "Kelas", "Mata pelajaran", "Guru", "Ruang", ...(onEdit ? ["Tindakan"] : [])].map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <th scope="row">{lessonTime(row)}</th>
              <td>{row.className}</td>
              <td>{row.subject}</td>
              <td>{row.teacherName}</td>
              <td>{row.room || "—"}</td>
              {onEdit && onRemove && (
                <td>
                  <div className="row">
                    <button type="button" className="btn btn-small" disabled={busy} onClick={() => onEdit(index)}>
                      Ubah
                    </button>
                    <button type="button" className="btn btn-small" disabled={busy} onClick={() => onRemove(index)}>
                      Hapus
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const byTime = (a: Lesson, b: Lesson) => a.weekday - b.weekday || a.start - b.start;

function Editor({ saved, classes, teachers, reload }: { saved: Draft; classes: Option[]; teachers: Teacher[]; reload: () => void }) {
  const { run, busy, error, clear } = useAction();
  const [lessons, setLessons] = useState<Lesson[]>(saved.lessons);
  const [timezone, setTimezone] = useState(saved.timezone);
  const [daysOff, setDaysOff] = useState(saved.daysOff.join(","));
  const [conflicts, setConflicts] = useState(saved.conflicts);
  const [editing, setEditing] = useState<number>();
  const className = new Map(classes.map((item) => [item.id, item.name]));
  const teacherName = new Map(teachers.map((item) => [item.id, item.name]));
  const change = (next: Lesson[]) => {
    setLessons(next);
    setConflicts([]);
    setEditing(undefined);
    clear();
  };
  const persist = (publish: boolean) => () =>
    run(async () => {
      const body = {
        version: saved.version,
        timezone: timezone as School["timezone"],
        daysOff: daysOff
          .split(",")
          .map((day) => day.trim())
          .filter(Boolean),
        lessons: lessons.map(({ classId, teacherId, weekday, start, end, subject, room }) => ({ classId, teacherId, weekday, start, end, subject, room })),
      };
      const draft = await call(api.PUT("/api/v1/school/timetable/draft", { body }));
      // The draft is stored now, so the page must continue from its new version even when publishing is refused.
      try {
        if (publish && draft.conflicts.length === 0) await call(api.POST("/api/v1/school/timetable/publication", { body: { version: draft.version } }));
      } finally {
        reload();
      }
    });
  const problem = error && (Object.values(error.fields)[0] ?? error.message);
  return (
    <section className="card stack">
      <h2>Draf jadwal</h2>
      <div className="columns">
        <SelectField label="Zona waktu sekolah" value={timezone} disabled={busy} onChange={(event) => setTimezone(event.target.value)}>
          {Object.entries(zones).map(([zone, label]) => (
            <option key={zone} value={zone}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Tanggal libur"
          hint="Pisahkan tanggal dengan koma. Format YYYY-MM-DD."
          value={daysOff}
          disabled={busy}
          onChange={(event) => setDaysOff(event.target.value)}
        />
      </div>
      <LessonTable
        rows={lessons.map((lesson) => ({
          ...lesson,
          className: className.get(lesson.classId) ?? "Kelas tidak tersedia",
          teacherName: teacherName.get(lesson.teacherId) ?? "Guru sudah tidak aktif",
        }))}
        busy={busy}
        onEdit={setEditing}
        onRemove={(index) => change(lessons.filter((_, other) => other !== index))}
      />
      {editing !== undefined && (
        <LessonForm
          key={editing}
          lesson={lessons[editing] ?? blank}
          classes={classes}
          teachers={teachers}
          onClose={() => setEditing(undefined)}
          onSave={(lesson) => change([...lessons.filter((_, other) => other !== editing), lesson].sort(byTime))}
        />
      )}
      {conflicts.length > 0 && (
        <Notice tone="danger">
          {conflicts.map((item, index) => (
            <p key={index}>{item.message}</p>
          ))}
        </Notice>
      )}
      {problem && (
        <Notice
          tone="danger"
          action={
            <button type="button" className="btn btn-small" onClick={reload}>
              Muat ulang
            </button>
          }
        >
          {problem}
        </Notice>
      )}
      <div className="row">
        <button type="button" className="btn" disabled={busy || !classes.length || !teachers.length} onClick={() => setEditing(lessons.length)}>
          Tambah pelajaran
        </button>
        <button type="button" className="btn" disabled={busy || editing !== undefined} onClick={persist(false)}>
          Simpan draf
        </button>
        <button type="button" className="btn btn-primary" disabled={busy || editing !== undefined} onClick={persist(true)}>
          Terbitkan jadwal
        </button>
      </div>
      {!classes.length && <Link href="/kelas-resmi">Buat kelas resmi untuk semester ini</Link>}
      {!teachers.length && <Link href="/undangan">Undang guru untuk mengisi jadwal</Link>}
    </section>
  );
}

function Manage({ onPublished }: { onPublished: () => void }) {
  const { school, reload: reloadSchool } = useSchool();
  const draft = useLoad("draft", () => call(api.GET("/api/v1/school/timetable/draft")));
  const classes = useLoad("classes", () => call(api.GET("/api/v1/school/classes")).then(({ items }) => items.filter((item) => item.academicYear === school.academicYear)));
  const teachers = useTeachers();
  const [round, setRound] = useState(0);
  const reload = () => {
    draft.reload();
    reloadSchool();
    setRound(round + 1);
    onPublished();
  };
  return (
    <Ready state={draft}>
      {(saved) => (
        <Ready state={classes}>
          {(rooms) => (
            <Ready state={teachers}>
              {(staff) => <Editor key={`${saved.version} ${saved.publishedVersion}`} saved={saved} classes={rooms} teachers={staff} reload={reload} />}
            </Ready>
          )}
        </Ready>
      )}
    </Ready>
  );
}

export function TimetableWorkspace() {
  const { school } = useSchool();
  const state = useLoad("published", () => call(api.GET("/api/v1/school/timetable")));
  return (
    <Ready state={state}>
      {(timetable) => (
        <div className="stack">
          <section className="card stack">
            <h2>Jadwal terbit</h2>
            <p>{termLabel(timetable)}</p>
            {timetable.daysOff.length > 0 && <p>Libur {timetable.daysOff.join(", ")}</p>}
            <LessonTable rows={timetable.lessons} />
          </section>
          {school.role === "ADMIN" && <Manage onPublished={state.reload} />}
        </div>
      )}
    </Ready>
  );
}
