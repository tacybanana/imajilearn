"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { dayText, Dialog, Dismiss, Form, FormError, text, TextArea, TextField, useAction, useI18n } from "@imajilearn/ui";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, MessageCircleIcon, PencilLineIcon, Trash2Icon, UploadIcon, UserPlusIcon } from "lucide-react";
import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { GuardianMessage } from "../../classwork/guardian-message";
import { nextRoll, parseRoster, studentLimit } from "../../classwork/roster";
import type { Semester } from "../../classwork/term";
import { AskDelete, useNotify } from "../../notify";

type Detail = Schemas["ClassroomDetail"];
type Student = Schemas["Student"];
type Open = { kind: "add" | "import" | "renumber" } | { kind: "edit" | "delete" | "message"; student: Student };
type DialogProps = { detail: Detail; onClose: () => void; onSaved: (message: string, tone?: "delete") => void };

export function Roster({ detail, semester, onChanged }: { detail: Detail; semester: Semester; onChanged: () => void }) {
  const { t, lang } = useI18n();
  const notify = useNotify();
  const [open, setOpen] = useState<Open>();
  const close = () => setOpen(undefined);
  const full = detail.students.length >= studentLimit;
  const dialog: DialogProps = {
    detail,
    onClose: close,
    onSaved: (message, tone) => {
      close();
      notify(message, tone);
      onChanged();
    },
  };
  return (
    <>
      <div className="roster-bar">
        <h3>{t("class.studentRoster")}</h3>
        <div className="button-row">
          {detail.students.length > 1 && (
            <button type="button" className="btn" onClick={() => setOpen({ kind: "renumber" })}>
              <ArrowUpDownIcon size={16} aria-hidden />
              {t("class.reorderRollNumbers")}
            </button>
          )}
          <button type="button" className="btn" disabled={full} onClick={() => setOpen({ kind: "import" })}>
            <UploadIcon size={16} aria-hidden />
            {t("class.importCsvPaste")}
          </button>
          <button type="button" className="btn btn-primary" disabled={full} onClick={() => setOpen({ kind: "add" })}>
            <UserPlusIcon size={16} aria-hidden />
            {t("class.addStudent")}
          </button>
        </div>
      </div>
      {detail.students.length === 0 ? (
        <div className="empty is-compact">
          <h3>{t("class.noStudentsInThisClassYet")}</h3>
          <p>{t("class.addStudentsIndividuallyOrPasteAListFromExcelOrCsv")}</p>
        </div>
      ) : (
        <div className="table-frame">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t("class.no")}</th>
                <th scope="col">{t("class.studentName")}</th>
                <th scope="col">NISN</th>
                <th scope="col">{t("class.status")}</th>
                <th scope="col" className="align-end">
                  {t("class.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {detail.students.map((student) => (
                <tr key={student.id}>
                  <td className="num strong">{student.rollNumber}</td>
                  <td className="strong">{student.name}</td>
                  <td className="num">{student.nisn ?? "—"}</td>
                  <td>
                    {student.leftOn ? (
                      <span className="pill is-left">
                        {t("class.left")} {dayText(student.leftOn, lang)}
                      </span>
                    ) : (
                      <span className="pill is-pass">{t("class.active")}</span>
                    )}
                  </td>
                  <td className="align-end row-actions">
                    {!student.leftOn && (
                      <button
                        type="button"
                        className="btn btn-row"
                        aria-label={t("class.messageTheGuardianOf", { name: student.name })}
                        onClick={() => setOpen({ kind: "message", student })}
                      >
                        <MessageCircleIcon size={15} aria-hidden />
                        {t("class.messageGuardian")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={t("class.editNamed", { name: student.name })}
                      title={t("class.editStudent")}
                      onClick={() => setOpen({ kind: "edit", student })}
                    >
                      <PencilLineIcon size={17} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="icon-btn is-danger"
                      aria-label={t("class.remove", { name: student.name })}
                      title={t("class.removeStudent")}
                      onClick={() => setOpen({ kind: "delete", student })}
                    >
                      <Trash2Icon size={17} aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open?.kind === "add" && <AddStudent {...dialog} />}
      {open?.kind === "import" && <ImportStudents {...dialog} />}
      {open?.kind === "renumber" && <Renumber {...dialog} />}
      {open?.kind === "edit" && <EditStudent {...dialog} student={open.student} />}
      {open?.kind === "delete" && <DeleteStudent {...dialog} student={open.student} />}
      {open?.kind === "message" && <GuardianMessage classroom={detail} student={open.student} semester={semester} onClose={close} />}
    </>
  );
}

const rollsOf = (detail: Detail) => detail.students.map((student) => student.rollNumber);

const addStudents = (detail: Detail, students: Schemas["StudentBody"][]) =>
  call(api.POST("/api/v1/classrooms/{id}/students", { params: { path: { id: detail.id } }, body: { version: detail.version, students } }));

const studentBody = (data: FormData) => ({ rollNumber: Number(text(data, "rollNumber")), name: text(data, "name"), nisn: text(data, "nisn") || null });

function StudentFields({ student, rollNumber, field }: { student?: Student; rollNumber: number; field: (name: string) => string | undefined }) {
  const { t } = useI18n();
  return (
    <>
      <div className="form-pair">
        <TextField
          label={`${t("class.rollNumber1")}${studentLimit})`}
          name="rollNumber"
          type="number"
          min={1}
          max={studentLimit}
          required
          defaultValue={rollNumber}
          error={field("rollNumber")}
        />
        <TextField
          label={t("class.nisnOptional10Digits")}
          name="nisn"
          maxLength={10}
          pattern="\d{10}"
          inputMode="numeric"
          placeholder="0123456789"
          defaultValue={student?.nisn ?? ""}
          error={field("nisn")}
        />
      </div>
      <TextField
        label={t("class.studentsFullName")}
        name="name"
        required
        maxLength={80}
        placeholder={t("class.studentName")}
        defaultValue={student?.name}
        error={field("name")}
        data-autofocus
      />
    </>
  );
}

function AddStudent({ detail, onClose, onSaved }: DialogProps) {
  const { t } = useI18n();
  const save = async (data: FormData) => {
    await addStudents(detail, [studentBody(data)]);
    onSaved(t("class.studentAdded"));
  };
  return (
    <Dialog title={`${t("class.addAStudentToClass")} ${detail.name}`} onClose={onClose}>
      <Form className="dialog-form" onSubmit={save}>
        {({ busy, field }) => (
          <>
            <StudentFields rollNumber={nextRoll(rollsOf(detail))} field={(name) => field(`students.0.${name}`)} />
            <footer>
              <Dismiss disabled={busy} />
              <button className="btn btn-primary" disabled={busy}>
                {t("class.saveStudent")}
              </button>
            </footer>
          </>
        )}
      </Form>
    </Dialog>
  );
}

function EditStudent({ detail, student, onClose, onSaved }: DialogProps & { student: Student }) {
  const { t } = useI18n();
  const [leftOn, setLeftOn] = useState(student.leftOn ?? "");
  const save = async (data: FormData) => {
    await call(
      api.PUT("/api/v1/classrooms/{id}/students/{studentId}", {
        params: { path: { id: detail.id, studentId: student.id } },
        body: { ...studentBody(data), leftOn: leftOn || null, version: detail.version },
      }),
    );
    onSaved(t("class.studentDetailsSaved"));
  };
  return (
    <Dialog title={t("class.editStudentDetails")} onClose={onClose}>
      <Form className="dialog-form" onSubmit={save}>
        {({ busy, field }) => (
          <>
            <StudentFields student={student} rollNumber={student.rollNumber} field={field} />
            <div className="with-button">
              <TextField
                label={t("class.dateLeftOrTransferredLeaveBlankIfActive")}
                type="date"
                value={leftOn}
                onChange={(event) => setLeftOn(event.target.value)}
                error={field("leftOn")}
              />
              {leftOn && (
                <button type="button" className="btn" onClick={() => setLeftOn("")}>
                  {t("class.reactivate")}
                </button>
              )}
            </div>
            <footer>
              <Dismiss disabled={busy} />
              <button className="btn btn-primary" disabled={busy}>
                {t("saveChanges")}
              </button>
            </footer>
          </>
        )}
      </Form>
    </Dialog>
  );
}

function DeleteStudent({ detail, student, onClose, onSaved }: DialogProps & { student: Student }) {
  const { t } = useI18n();
  const remove = async () => {
    await call(api.DELETE("/api/v1/classrooms/{id}/students/{studentId}", { params: { path: { id: detail.id, studentId: student.id }, query: { version: detail.version } } }));
    onSaved(t("class.studentRemoved", { name: student.name }), "delete");
  };
  return (
    <AskDelete
      title={t("class.remove1174", { name: student.name })}
      body={
        <p>
          {t("class.rollNumber")} {student.rollNumber}. {t("class.removeStudentHint")}
        </p>
      }
      action={t("class.removeStudent")}
      onConfirm={remove}
      onClose={onClose}
    />
  );
}

function ImportStudents({ detail, onClose, onSaved }: DialogProps) {
  const { t } = useI18n();
  const [pasted, setPasted] = useState("");
  const { rows, ready } = useMemo(() => parseRoster(pasted, rollsOf(detail)), [pasted, detail]);
  const broken = rows.length - ready.length;
  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const content = await input.files?.[0]?.text();
    if (content !== undefined) setPasted(content);
    // The same file can be chosen again after it was corrected.
    input.value = "";
  };
  const save = async () => {
    await addStudents(detail, ready);
    onSaved(t("class.studentsImported", { count: ready.length }));
  };
  return (
    <Dialog title={`${t("class.importStudentsClass")} ${detail.name}`} wide onClose={onClose}>
      <Form className="dialog-form" onSubmit={save}>
        {({ busy }) => (
          <>
            <div className="row-between">
              <span className="quiet">
                {t("class.pasteRows")} <code>{t("class.noNameNisn")}</code> {t("class.fromExcelOrCsvOrEnterOneNamePerLine")}
              </span>
              <label className="btn btn-file">
                <UploadIcon size={16} aria-hidden />
                {t("class.chooseCsvOrTxtFile")}
                <input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={readFile} />
              </label>
            </div>
            <TextArea
              label={t("class.studentList")}
              rows={6}
              placeholder={"1\tAhmad Fauzi\t0123456789\n2\tBunga Citra\t0123456790"}
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              data-autofocus
            />
            {rows.length > 0 && (
              <div>
                <p className="import-count">
                  <span>
                    {t("class.readyToImport")} {t("class.studentCount", { count: ready.length })}
                  </span>
                  {broken > 0 && (
                    <span className="is-wrong">
                      {t("class.needsCorrection")} {t("class.rowCount", { count: broken })}
                    </span>
                  )}
                </p>
                <div className="preview-frame">
                  <table className="table">
                    <thead>
                      <tr>
                        <th scope="col">{t("class.no")}</th>
                        <th scope="col">{t("class.name")}</th>
                        <th scope="col">NISN</th>
                        <th scope="col">{t("class.status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.line}>
                          <td className="num">{row.rollNumber ?? "—"}</td>
                          <td>{row.name || "—"}</td>
                          <td className="num">{row.nisn ?? "—"}</td>
                          <td>
                            {row.problem ? (
                              <span className="is-wrong">{t(`import.${row.problem.reason}`, { limit: studentLimit, number: row.problem.number ?? "" })}</span>
                            ) : (
                              <span className="pill is-pass">{t("class.valid")}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            <footer>
              <Dismiss disabled={busy} />
              <button className="btn btn-primary" disabled={busy || ready.length === 0 || broken > 0}>
                {busy ? t("class.importing") : t("class.importCount", { count: ready.length })}
              </button>
            </footer>
          </>
        )}
      </Form>
    </Dialog>
  );
}

type Place = { studentId: string; name: string; rollNumber: string };

function Renumber({ detail, onClose, onSaved }: DialogProps) {
  const { t } = useI18n();
  const { run, busy, error } = useAction();
  const [invalid, setInvalid] = useState<string>();
  const [order, setOrder] = useState<Place[]>(() => detail.students.map(({ id, name, rollNumber }) => ({ studentId: id, name, rollNumber: String(rollNumber) })));
  const swap = (a: number, b: number) => {
    const next = order.map((place) => ({ ...place }));
    [next[a]!.rollNumber, next[b]!.rollNumber] = [next[b]!.rollNumber, next[a]!.rollNumber];
    setOrder(next.sort((x, y) => Number(x.rollNumber) - Number(y.rollNumber)));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const numbers = order.map((place) => Number(place.rollNumber));
    const twice = numbers.find((number, index) => numbers.indexOf(number) !== index);
    if (twice !== undefined) return setInvalid(t("class.rollNumberIsDuplicatedGiveEachStudentAUniqueNumber", { number: twice }));
    setInvalid(undefined);
    void run(async () => {
      await call(
        api.PUT("/api/v1/classrooms/{id}/roll-numbers", {
          params: { path: { id: detail.id } },
          body: { version: detail.version, order: order.map(({ studentId, rollNumber }) => ({ studentId, rollNumber: Number(rollNumber) })) },
        }),
      );
      onSaved(t("class.rollNumbersUpdated"));
    });
  };
  return (
    <Dialog title={t("class.reorderOrSwapRollNumbers")} onClose={onClose} locked={busy}>
      <form className="dialog-form" onSubmit={submit}>
        <div className="row-between">
          <span className="quiet">{t("class.changeNumbersOrSwapStudentsInOneOperation")}</span>
          <button type="button" className="btn" onClick={() => setOrder(order.map((place, index) => ({ ...place, rollNumber: String(index + 1) })))}>
            {t("class.renumber1")}
            {order.length}
          </button>
        </div>
        <div className="renumber-list">
          {order.map((place, index) => (
            <div key={place.studentId} className="renumber-row">
              <input
                type="number"
                min={1}
                max={studentLimit}
                required
                aria-label={t("class.rollNumberFor", { name: place.name })}
                value={place.rollNumber}
                onChange={(event) => setOrder(order.map((item, at) => (at === index ? { ...item, rollNumber: event.target.value } : item)))}
              />
              <span className="strong">{place.name}</span>
              <div>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={index === 0}
                  aria-label={t("class.moveUp", { name: place.name })}
                  title={t("class.swapWithStudentAbove")}
                  onClick={() => swap(index, index - 1)}
                >
                  <ArrowUpIcon size={16} aria-hidden />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={index === order.length - 1}
                  aria-label={t("class.moveDown", { name: place.name })}
                  title={t("class.swapWithStudentBelow")}
                  onClick={() => swap(index, index + 1)}
                >
                  <ArrowDownIcon size={16} aria-hidden />
                </button>
              </div>
            </div>
          ))}
        </div>
        {invalid && (
          <p className="field-error" role="alert">
            {invalid}
          </p>
        )}
        <FormError error={error} />
        <footer>
          <Dismiss disabled={busy} />
          <button className="btn btn-primary" disabled={busy}>
            {t("class.saveOrder")}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
