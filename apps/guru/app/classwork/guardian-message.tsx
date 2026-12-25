"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Dialog, Dismiss, SelectField, TextArea, useAccount, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { CopyIcon, MessageCircleIcon, RotateCcwIcon } from "lucide-react";
import { useState } from "react";
import { messageKinds, messageLimit, nothingToSay, subjectOf, writeMessage, type Facts, type MessageKind } from "./message-text";
import { SemesterOptions } from "./shell";
import { semesterOf, type Semester } from "./term";

type Props = {
  classroom: Schemas["Classroom"];
  student: Pick<Schemas["Student"], "id" | "name">;
  semester: Semester;
  startKind?: MessageKind;
  onClose: () => void;
};

async function loadFacts(id: string, studentId: string, semester: Semester): Promise<Facts> {
  const path = { id };
  const [attendance, notes, books] = await Promise.all([
    call(api.GET("/api/v1/classrooms/{id}/attendance", { params: { path, query: { semester } } })),
    // Private notes are not even asked for.
    call(api.GET("/api/v1/classrooms/{id}/notes", { params: { path, query: { studentId, semester, shareable: true } } })),
    call(api.GET("/api/v1/classrooms/{id}/gradebooks/{semester}", { params: { path: { id, semester } } })),
  ]);
  return {
    subjects: books.items.flatMap((book) => subjectOf(book, studentId) ?? []),
    attendance: attendance.students.find((row) => row.studentId === studentId),
    notes: notes.items,
    absenceLimit: attendance.threshold,
  };
}

/** Drafts a WhatsApp message from the records of one student. The teacher edits and sends it; nothing is stored. */
export function GuardianMessage({ classroom, student, semester: startSemester, startKind = "RINGKASAN_SEMESTER", onClose }: Props) {
  const { t } = useI18n();
  const { me } = useAccount();
  const errorText = useErrorText();
  const [semester, setSemester] = useState(startSemester);
  const [kind, setKind] = useState<MessageKind>(startKind);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [copy, setCopy] = useState<"done" | "blocked">();
  const facts = useLoad(`${classroom.id}|${student.id}|${semester}`, () => loadFacts(classroom.id, student.id, semester));

  const people = { student: student.name, classroom: classroom.name, semester, teacher: me.name, school: me.school };
  const draft = facts.data && writeMessage(kind, people, facts.data);
  const key = `${semester}:${kind}`;
  const message = draft ? (edits[key] ?? draft.text) : "";
  const edited = message !== draft?.text;
  const tooLong = message.length > messageLimit;
  const ready = message.trim() !== "";
  const edit = (next: Record<string, string>) => {
    setEdits(next);
    setCopy(undefined);
  };
  return (
    <Dialog title={`${t("class.guardianMessage")} ${student.name}`} wide className="is-large" onClose={onClose}>
      <div className="guardian">
        <p className="info-note">
          {t("class.class")} {classroom.name}
          {t("class.theMessageIsDraftedFromExistingRecords")}
        </p>
        <SelectField label={t("class.semester")} value={semester} onChange={(event) => setSemester(semesterOf(event.target.value) ?? 1)}>
          <SemesterOptions />
        </SelectField>
        <div className="message-kinds" role="group" aria-label={t("class.messageType")}>
          {messageKinds.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={kind === item}
              className={kind === item ? "message-kind is-active" : "message-kind"}
              onClick={() => {
                setKind(item);
                setCopy(undefined);
              }}
            >
              <strong>{t(`parentKind.${item}`)}</strong>
              <span>{t(`parentDescription.${item}`)}</span>
            </button>
          ))}
        </div>
        {facts.loading && (
          <p className="info-note" role="status">
            {t("class.loadingStudentData")}
          </p>
        )}
        {facts.error && (
          <div role="alert">
            <p className="field-error">
              {t("class.couldntLoadStudentData2")} {errorText(facts.error)}
            </p>
            <button type="button" className="btn" onClick={facts.reload}>
              <RotateCcwIcon size={16} aria-hidden /> {t("retry")}
            </button>
          </div>
        )}
        {facts.data && !draft && (
          <p className="info-note message-empty" role="status">
            {nothingToSay[kind]}
          </p>
        )}
        {draft && (
          <div>
            <TextArea label={t("class.messageEditable")} rows={14} value={message} onChange={(event) => edit({ ...edits, [key]: event.target.value })} />
            <div className="message-meta">
              <span className={tooLong ? "message-count is-over" : "message-count"}>
                {message.length}/{messageLimit} {t("class.characters")}
              </span>
              {draft.shortened && !edited && <span className="message-count">{t("class.someDetailsWereShortenedToFit")}</span>}
              {edited && (
                <button type="button" className="btn btn-plain" onClick={() => edit({ ...edits, [key]: draft.text })}>
                  <RotateCcwIcon size={15} aria-hidden /> {t("class.resetToTheGeneratedDraft")}
                </button>
              )}
            </div>
            {tooLong && (
              <p className="field-error" role="alert">
                {t("class.thisMessageExceeds")} {messageLimit} {t("class.charactersShortenItSoTheWhatsappLink")}
              </p>
            )}
          </div>
        )}
        {copy === "blocked" && (
          <p className="field-error" role="alert">
            {t("class.thisBrowserCantCopyAutomaticallySelect")}
          </p>
        )}
        <p className="info-note">{t("class.theGuardiansPhoneNumberIsKept")}</p>
        <footer>
          <Dismiss>{t("close")}</Dismiss>
          <button
            type="button"
            className="btn"
            disabled={!ready}
            onClick={() =>
              navigator.clipboard.writeText(message).then(
                () => setCopy("done"),
                () => setCopy("blocked"),
              )
            }
          >
            <CopyIcon size={16} aria-hidden /> {t(copy === "done" ? "class.copied" : "class.copyMessage")}
          </button>
          <a
            className="btn btn-primary"
            aria-disabled={!ready}
            href={ready ? `https://wa.me/?text=${encodeURIComponent(message)}` : undefined}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircleIcon size={16} aria-hidden /> {t("class.openWhatsapp")}
          </a>
        </footer>
      </div>
    </Dialog>
  );
}
