"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Dialog, Dismiss, Form, SelectField, text, TextArea, TextField, useI18n } from "@imajilearn/ui";
import { FileTextIcon, UploadIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Mascot } from "../mascot";

type Material = Schemas["Material"];
type Subject = Schemas["Subject"];
type FormProps = { subjects: Subject[]; startSubject?: string; onSaved: (material: Material) => void; cancel: (busy: boolean) => ReactNode };

const fileLimit = 10 * 1024 * 1024;
const textLimit = 40_000;

/** Returns a text key that explains why a file cannot be used, before it travels to the server. */
async function problemOf(file: File) {
  if (!/\.(pdf|txt)$/i.test(file.name)) return "studio.materialFileType";
  if (!file.size || file.size > fileLimit) return "studio.materialFileSize";
  if (/\.txt$/i.test(file.name)) {
    const body = await file.text();
    if (!body.trim() || body.length > textLimit) return "studio.materialTextFileSize";
  }
  return undefined;
}

export function UploadForm({ subjects, startSubject = "", onSaved, cancel }: FormProps) {
  const { t } = useI18n();
  // The same number goes out again after a failed request, so a retry never stores the file twice.
  const [id] = useState(() => crypto.randomUUID());
  const [file, setFile] = useState<File>();
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState<string>();
  const picker = useRef<HTMLInputElement>(null);
  const choose = async (next?: File) => {
    if (!next) return;
    const wrong = await problemOf(next);
    setProblem(wrong);
    setFile(wrong ? undefined : next);
    if (!wrong) setTitle(next.name.replace(/\.[^.]+$/, "").slice(0, 120));
  };
  const save = async (data: FormData) => {
    if (!file && !text(data, "text")) return setProblem("studio.materialSourceRequired");
    data.set("id", id);
    if (file) data.set("file", file);
    // openapi-fetch turns a body into JSON unless it is told how to send it.
    onSaved(await call(api.POST("/api/v1/materials", { body: data as never, bodySerializer: (body: unknown) => body as FormData })));
  };
  return (
    <Form className="source-form" onSubmit={save}>
      {({ busy, field }) => (
        <>
          <SelectField label={t("studio.optionalSubject")} name="subjectId" defaultValue={startSubject} error={field("subjectId")}>
            <option value="">{t("studio.noSubject")}</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </SelectField>
          <div
            className="source-upload"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              void choose(event.dataTransfer.files[0]);
            }}
          >
            {file ? <FileTextIcon size={30} aria-hidden /> : <UploadIcon size={30} aria-hidden />}
            <div>{file ? <strong>{file.name}</strong> : <p>{t("studio.materialFileTypesAndLimit")}</p>}</div>
            <button type="button" className="btn" disabled={busy} onClick={() => picker.current?.click()}>
              {t(file ? "studio.replaceFile" : "studio.chooseFile")}
            </button>
            <input
              ref={picker}
              className="source-file-input"
              type="file"
              accept=".pdf,.txt"
              tabIndex={-1}
              aria-label={t("studio.chooseMaterialFile")}
              onChange={(event) => {
                void choose(event.target.files?.[0]);
                // The same file can be chosen again after it was corrected.
                event.target.value = "";
              }}
            />
          </div>
          <TextField
            label={t("studio.materialTitle")}
            name="title"
            required
            maxLength={120}
            placeholder={t("studio.materialTitlePlaceholder")}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            error={field("title")}
          />
          <TextArea
            label={
              <>
                {t("studio.materialText")} <span>{t("studio.optionalWithPdf")}</span>
              </>
            }
            name="text"
            rows={3}
            maxLength={textLimit}
            placeholder={t("studio.materialTextPlaceholder")}
            error={field("text")}
          />
          {(problem || field("file")) && (
            <p className="field-error" role="alert">
              {problem ? t(problem) : field("file")}
            </p>
          )}
          <footer className="source-actions">
            {cancel(busy)}
            <button className="btn btn-primary" disabled={busy}>
              {t(busy ? "studio.saving" : "studio.saveMaterial")}
            </button>
          </footer>
        </>
      )}
    </Form>
  );
}

export function UploadDialog({ onClose, ...props }: Omit<FormProps, "cancel"> & { onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog title={t("studio.uploadMaterial")} wide className="source-dialog" intro={<Mascot kind="pen" mood="think" />} onClose={onClose}>
      <UploadForm {...props} cancel={(busy) => <Dismiss disabled={busy} />} />
    </Dialog>
  );
}
