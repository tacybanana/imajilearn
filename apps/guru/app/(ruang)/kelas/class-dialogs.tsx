"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Dialog, Dismiss, Form, SelectField, text, TextField, useI18n } from "@imajilearn/ui";
import { useState } from "react";
import { AskDelete, useNotify } from "../../notify";

type Classroom = Schemas["Classroom"];

const classLimit = 12;

export function ClassDialog({ detail, year, onClose, onSaved }: { detail?: Classroom; year: number; onClose: () => void; onSaved: (classroom: Classroom) => void }) {
  const { t } = useI18n();
  const notify = useNotify();
  const save = async (data: FormData) => {
    const body = { name: text(data, "name"), grade: Number(text(data, "grade")) };
    const saved = detail
      ? await call(api.PUT("/api/v1/classrooms/{id}", { params: { path: { id: detail.id } }, body: { ...body, version: detail.version } }))
      : await call(api.POST("/api/v1/classrooms", { body: { ...body, academicYear: Number(text(data, "academicYear")) } }));
    notify(t(detail ? "class.classUpdated" : "class.classAdded", { name: saved.name }));
    onSaved(saved);
  };
  return (
    <Dialog title={detail ? t("class.editNamedClass", { name: detail.name }) : t("class.addNewClass")} onClose={onClose}>
      <Form className="dialog-form" onSubmit={save}>
        {({ busy, field }) => (
          <>
            <TextField
              label={t("class.className")}
              name="name"
              required
              maxLength={40}
              placeholder={t("class.eG4a")}
              defaultValue={detail?.name}
              error={field("name")}
              data-autofocus
            />
            <div className="form-pair">
              <SelectField label={t("class.gradeLevel")} name="grade" defaultValue={detail?.grade ?? 4} error={field("grade")}>
                {[1, 2, 3, 4, 5, 6].map((grade) => (
                  <option key={grade} value={grade}>
                    {t("class.class")} {grade}
                  </option>
                ))}
              </SelectField>
              <TextField
                label={t("class.schoolYearStart820")}
                name="academicYear"
                type="number"
                min={2000}
                max={2100}
                required
                disabled={Boolean(detail)}
                defaultValue={year}
                error={field("academicYear")}
              />
            </div>
            {!detail && (
              <p className="quiet">
                {t("class.maximum", { count: classLimit })} {t("class.classesPerSchoolYear")}
              </p>
            )}
            <footer>
              <Dismiss disabled={busy} />
              <button className="btn btn-primary" disabled={busy}>
                {t(busy ? "class.saving" : "class.saveClass")}
              </button>
            </footer>
          </>
        )}
      </Form>
    </Dialog>
  );
}

export function DeleteClass({ detail, onClose, onDeleted }: { detail: Classroom; onClose: () => void; onDeleted: () => void }) {
  const { t } = useI18n();
  const notify = useNotify();
  const [typed, setTyped] = useState("");
  const remove = async () => {
    await call(api.DELETE("/api/v1/classrooms/{id}", { params: { path: { id: detail.id }, query: { version: detail.version } } }));
    notify(t("class.classDeleted", { name: detail.name }), "delete");
    onDeleted();
  };
  return (
    <AskDelete
      title={t("class.deleteClass860", { name: detail.name })}
      body={
        <>
          <p>{t("class.deleteClassConfirmation", { name: detail.name })}</p>
          <TextField
            label={t("class.enterTheClassName")}
            maxLength={40}
            placeholder={detail.name}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
          />
        </>
      }
      action={t("class.deleteClass")}
      blocked={typed.trim() !== detail.name}
      onConfirm={remove}
      onClose={onClose}
    />
  );
}
