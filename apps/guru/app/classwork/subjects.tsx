"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Dialog, Form, TextField, text, useI18n } from "@imajilearn/ui";
import { PencilIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { AskDelete, useNotify } from "../notify";

type Subject = Schemas["Subject"];

/** Adds, renames and deletes the subjects a teacher teaches. */
export function SubjectManager({ subjects, onChange, onClose }: { subjects: Subject[]; onChange: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const notify = useNotify();
  const [editing, setEditing] = useState<Subject>();
  const [removing, setRemoving] = useState<Subject>();
  const [saves, setSaves] = useState(0);
  const save = async (data: FormData) => {
    const body = { name: text(data, "name") };
    await call(editing ? api.PUT("/api/v1/subjects/{id}", { params: { path: { id: editing.id } }, body }) : api.POST("/api/v1/subjects", { body }));
    notify(t(editing ? "class.subjectRenamed" : "class.subjectAdded"));
    setEditing(undefined);
    setSaves(saves + 1);
    onChange();
  };
  if (removing) {
    return (
      <AskDelete
        title={t("class.confirmDeleteSubject")}
        body={
          <p>
            {t("class.folder")} <strong>{removing.name}</strong> {t("class.folderDeleteSuffix")}
          </p>
        }
        action={t("class.deleteSubject")}
        onClose={() => setRemoving(undefined)}
        onConfirm={async () => {
          await call(api.DELETE("/api/v1/subjects/{id}", { params: { path: { id: removing.id } } }));
          notify(t("class.folderDeleted"), "delete");
          if (editing?.id === removing.id) setEditing(undefined);
          onChange();
        }}
      />
    );
  }
  return (
    <Dialog title={t("class.manageSubjects")} className="subject-manager" onClose={onClose}>
      <Form key={`${editing?.id}|${saves}`} className="" onSubmit={save}>
        {({ busy, field }) => (
          <>
            <TextField
              label={t("class.subjectName")}
              name="name"
              required
              maxLength={80}
              placeholder={t("class.subjectNameExample")}
              defaultValue={editing?.name}
              error={field("name")}
              data-autofocus
            />
            <div className="button-row">
              <button className="btn btn-primary" disabled={busy}>
                {t(editing ? "class.save" : "class.addSubject")}
              </button>
              {editing && (
                <button type="button" className="btn" onClick={() => setEditing(undefined)}>
                  {t("cancel")}
                </button>
              )}
            </div>
          </>
        )}
      </Form>
      <ul className="subject-list">
        {subjects.map((subject) => (
          <li key={subject.id}>
            <span>{subject.name}</span>
            <button type="button" className="icon-btn" aria-label={t("class.renameNamed", { name: subject.name })} title={t("class.rename")} onClick={() => setEditing(subject)}>
              <PencilIcon size={19} aria-hidden />
            </button>
            <button
              type="button"
              className="icon-btn is-danger"
              aria-label={t("class.deleteSubjectNamed", { name: subject.name })}
              title={t("class.deleteSubject")}
              onClick={() => setRemoving(subject)}
            >
              <Trash2Icon size={19} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
