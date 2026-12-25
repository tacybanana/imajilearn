"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { ErrorNotice, Form, Ready, SelectField, TextField, download, text, useAction, useLoad } from "@imajilearn/ui";
import { ClassEntries, ClassSelect, StudentTable, schoolYear } from "@imajilearn/ui/official";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useSchool } from "../school-frame";
import { useTeachers, type Teacher } from "../teachers";

type Detail = Schemas["OfficialClassDetail"];
type Student = Schemas["OfficialStudent"];

function Backup({ grace }: { grace?: boolean }) {
  const { busy, error, run } = useAction();
  const save = (format: "json" | "xlsx") => () => run(() => download(`/api/v1/school/archive?format=${format}`));
  return (
    <section className="card stack">
      {grace && <h2>Masa cadangan</h2>}
      <div className="row">
        <button type="button" className="btn" disabled={busy} onClick={save("json")}>
          Unduh cadangan sekolah (.json)
        </button>
        <button type="button" className="btn" disabled={busy} onClick={save("xlsx")}>
          Unduh kelas resmi (.xlsx)
        </button>
      </div>
      {busy && <p role="status">Menyiapkan unduhan…</p>}
      <ErrorNotice error={error} />
      {grace && <Link href="/langganan">Lihat langganan</Link>}
    </section>
  );
}

function CreateClass({ onCreated }: { onCreated: (id: string) => void }) {
  const [round, setRound] = useState(0);
  return (
    <Form
      key={round}
      className="card stack"
      onSubmit={async (data) => {
        onCreated((await call(api.POST("/api/v1/school/classes", { body: { name: text(data, "name") } }))).id);
        setRound(round + 1);
      }}
    >
      {({ busy, field }) => (
        <>
          <TextField label="Nama kelas" name="name" maxLength={60} required error={field("name")} />
          <div>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Menyimpan…" : "Buat kelas"}
            </button>
          </div>
        </>
      )}
    </Form>
  );
}

function Assignment({ detail, teachers, onSaved }: { detail: Detail; teachers: Teacher[]; onSaved: () => void }) {
  const submit = (data: FormData) =>
    call(
      api.PUT("/api/v1/school/classes/{id}", { params: { path: { id: detail.id } }, body: { name: detail.name, homeroomId: text(data, "homeroomId"), version: detail.version } }),
    ).then(onSaved);
  return (
    <Form key={detail.version} className="stack" onSubmit={submit}>
      {({ busy, field }) => (
        <>
          <SelectField label="Guru yang ditugaskan" name="homeroomId" defaultValue={detail.homeroomId ?? ""} error={field("homeroomId")}>
            <option value="">Belum ditugaskan</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name}
              </option>
            ))}
          </SelectField>
          <div>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan penugasan"}
            </button>
          </div>
        </>
      )}
    </Form>
  );
}

function StudentForm({ classId, student, onSaved, onClose }: { classId: string; student?: Student; onSaved: () => void; onClose: () => void }) {
  const submit = async (data: FormData) => {
    const body = { name: text(data, "name"), rollNumber: Number(text(data, "rollNumber")) };
    await call(
      student
        ? api.PUT("/api/v1/school/classes/{id}/students/{studentId}", {
            params: { path: { id: classId, studentId: student.id } },
            body: { ...body, active: text(data, "active") === "yes" },
          })
        : api.POST("/api/v1/school/classes/{id}/students", { params: { path: { id: classId } }, body: { students: [body] } }),
    );
    onSaved();
    onClose();
  };
  return (
    <Form className="stack" onSubmit={submit}>
      {({ busy, field }) => (
        <>
          <div className="columns">
            <TextField label="Nama siswa" name="name" defaultValue={student?.name} maxLength={80} required error={field("name")} />
            <TextField label="Nomor absen" name="rollNumber" type="number" min={1} max={999} defaultValue={student?.rollNumber} required error={field("rollNumber")} />
            {student && (
              <SelectField label="Status" name="active" defaultValue={student.active ? "yes" : "no"}>
                <option value="yes">Aktif</option>
                <option value="no">Tidak aktif</option>
              </SelectField>
            )}
          </div>
          <div className="row">
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan siswa"}
            </button>
            <button className="btn" type="button" onClick={onClose}>
              Batal
            </button>
          </div>
        </>
      )}
    </Form>
  );
}

function Students({ detail, manage, reload }: { detail: Detail; manage: boolean; reload: () => void }) {
  const [editing, setEditing] = useState<Student | "new">();
  return (
    <section className="card stack">
      <div className="row">
        <h2>Siswa</h2>
        {manage && !editing && (
          <button type="button" className="btn" onClick={() => setEditing("new")}>
            Tambah siswa
          </button>
        )}
        {manage && detail.students > 0 && (
          <Link className="btn" href={`/kelas-resmi/kartu?kelas=${detail.id}`}>
            Cetak kartu presensi
          </Link>
        )}
      </div>
      {editing && (
        <StudentForm
          key={editing === "new" ? "new" : editing.id}
          classId={detail.id}
          student={editing === "new" ? undefined : editing}
          onSaved={reload}
          onClose={() => setEditing(undefined)}
        />
      )}
      <StudentTable roster={detail.roster} onEdit={manage ? setEditing : undefined} />
    </section>
  );
}

function ClassDetail({ id, admin, reloadList }: { id: string; admin: boolean; reloadList: () => void }) {
  const state = useLoad(id, () => call(api.GET("/api/v1/school/classes/{id}", { params: { path: { id } } })));
  const teachers = useTeachers();
  const reload = () => {
    state.reload();
    reloadList();
  };
  return (
    <Ready state={state}>
      {(detail) => (
        <>
          <section className="card stack">
            <h2>{detail.name}</h2>
            <p className="muted">{schoolYear(detail.academicYear)}</p>
            {admin ? (
              <Ready state={teachers}>{(items) => <Assignment detail={detail} teachers={items} onSaved={reload} />}</Ready>
            ) : (
              <p>{detail.homeroomName ?? "Belum ditugaskan"}</p>
            )}
          </section>
          <Students detail={detail} manage={admin} reload={reload} />
          <ClassEntries detail={detail} reload={state.reload} />
        </>
      )}
    </Ready>
  );
}

function Classes({ admin }: { admin: boolean }) {
  const router = useRouter();
  const wanted = useSearchParams().get("kelas");
  const state = useLoad("classes", () => call(api.GET("/api/v1/school/classes")));
  const open = (id: string) => router.replace(`/kelas-resmi?kelas=${id}`, { scroll: false });
  return (
    <>
      {admin && (
        <>
          <CreateClass
            onCreated={(id) => {
              state.reload();
              open(id);
            }}
          />
          <Backup />
        </>
      )}
      <Ready state={state}>
        {({ items }) => {
          const current = items.find((item) => item.id === wanted) ?? items[0];
          if (!current) return <p className="state">Belum ada kelas resmi.</p>;
          return (
            <>
              <ClassSelect items={items} value={current.id} onChange={open} />
              <ClassDetail key={current.id} id={current.id} admin={admin} reloadList={state.reload} />
            </>
          );
        }}
      </Ready>
    </>
  );
}

export function OfficialClasses() {
  const { school } = useSchool();
  return <div className="stack plain-labels">{school.plan.phase === "grace" ? <Backup grace /> : <Classes admin={school.role === "ADMIN"} />}</div>;
}
