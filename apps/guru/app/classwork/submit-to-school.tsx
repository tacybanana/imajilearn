"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Dialog, Dismiss, Form, SelectField, ErrorNotice, text, useAction } from "@imajilearn/ui";
import { schoolYear } from "@imajilearn/ui/official";
import { SchoolIcon, Undo2Icon } from "lucide-react";
import { useState } from "react";
import { useMySchool } from "./my-school";
import "./submit-to-school.css";

type School = Schemas["School"];
type Submission = Schemas["SchoolSubmission"];
type Source = { kind: Submission["kind"]; id: string; title: string; mediaId?: string };

function SubmitForm({ source, school, onSubmitted }: { source: Source; school: School; onSubmitted: (made: Submission) => void }) {
  // The ID stays the same for the same choice, so a retry after a lost answer does not submit twice.
  const [attempt, setAttempt] = useState({ choice: "", id: "" });
  const submit = async (data: FormData) => {
    const [year, semester] = [text(data, "year"), text(data, "semester")];
    const choice = `${year}:${semester}`;
    const id = attempt.choice === choice ? attempt.id : crypto.randomUUID();
    setAttempt({ choice, id });
    const body = {
      id,
      kind: source.kind,
      sourceId: source.id,
      ...(source.mediaId && { mediaId: source.mediaId }),
      academicYear: Number(year),
      semester: semester === "1" ? 1 : 2,
    } as const;
    onSubmitted(await call(api.POST("/api/v1/school/submissions", { body })));
  };
  return (
    <Form className="stack" onSubmit={submit}>
      {({ busy }) => (
        <>
          <p className="submit-school-item">
            <strong>{source.title}</strong>
            <span>{school.name}</span>
          </p>
          <div className="submit-school-period">
            <SelectField label="Tahun ajaran" name="year" defaultValue={school.academicYear} disabled={busy}>
              {[-1, 0, 1].map((step) => (
                <option key={step} value={school.academicYear + step}>
                  {schoolYear(school.academicYear + step)}
                </option>
              ))}
            </SelectField>
            <SelectField label="Semester" name="semester" defaultValue={school.semester} disabled={busy}>
              <option value="1">Semester 1</option>
              <option value="2">Semester 2</option>
            </SelectField>
          </div>
          <p className="submit-school-privacy">Hanya salinan perangkat ini yang diajukan ke sekolah; draf pribadi tetap milik Anda.</p>
          <footer>
            <Dismiss disabled={busy} />
            <button className="btn btn-primary" disabled={busy}>
              <SchoolIcon size={18} aria-hidden />
              {busy ? "Mengajukan…" : "Ajukan"}
            </button>
          </footer>
        </>
      )}
    </Form>
  );
}

function Submitted({ submission, school, onWithdrawn }: { submission: Submission; school: School; onWithdrawn: (now: Submission) => void }) {
  const { busy, error, run } = useAction();
  const withdraw = async () => onWithdrawn(await call(api.DELETE("/api/v1/school/submissions/{id}", { params: { path: { id: submission.id } } })));
  return (
    <div className="stack">
      <p role="status">{submission.withdrawnAt ? "Pengajuan ditarik" : "Berhasil diajukan ke sekolah"}</p>
      <p className="submit-school-item">
        <strong>{submission.title}</strong>
        <span>{school.name}</span>
      </p>
      <ErrorNotice error={error} />
      <footer>
        {!submission.withdrawnAt && (
          <button type="button" className="btn" disabled={busy} onClick={() => run(withdraw)}>
            <Undo2Icon size={17} aria-hidden />
            {busy ? "Menarik…" : "Tarik pengajuan"}
          </button>
        )}
        <Dismiss className="btn btn-primary" disabled={busy}>
          Selesai
        </Dismiss>
      </footer>
    </div>
  );
}

/** Hands a copy of this work to the school. Shows nothing to teachers without one. */
export function SubmitToSchool({ disabled, ...source }: Source & { disabled?: boolean }) {
  const { data: school } = useMySchool();
  const [open, setOpen] = useState(false);
  const [submission, setSubmission] = useState<Submission>();
  if (school?.plan.phase !== "active") return null;
  return (
    <>
      <button type="button" className="btn submit-school-button" disabled={disabled} onClick={() => setOpen(true)}>
        <SchoolIcon size={17} aria-hidden />
        Ajukan ke Sekolah
      </button>
      {open && (
        <Dialog
          title="Ajukan ke Sekolah"
          className="submit-school-dialog"
          onClose={() => {
            setOpen(false);
            setSubmission(undefined);
          }}
        >
          {submission ? (
            <Submitted submission={submission} school={school} onWithdrawn={setSubmission} />
          ) : (
            <SubmitForm source={source} school={school} onSubmitted={setSubmission} />
          )}
        </Dialog>
      )}
    </>
  );
}
