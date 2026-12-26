"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Dialog, Dismiss, Form, SelectField, text, TextField, useI18n, useLoad } from "@imajilearn/ui";
import { clock } from "@imajilearn/ui/official";
import { loadClassrooms } from "../../classwork/shell";
import type { Term } from "../../classwork/term";
import { useNotify } from "../../notify";

type Slot = Schemas["Slot"];
type Props = { term: Term; /** Starts a new lesson on this day. */ weekday?: number; slot?: Slot; subjects: Schemas["Subject"][]; onClose: () => void; onSaved: () => void };

/** "07:15" becomes 435 */
function minutesOf(time: string) {
  const [hours, minutes] = time.split(":").map(Number) as [number, number];
  return hours * 60 + minutes;
}

export function SlotDialog({ term, weekday = 1, slot, subjects, onClose, onSaved }: Props) {
  const { t } = useI18n();
  const notify = useNotify();
  const classrooms = useLoad("classrooms", loadClassrooms);
  const save = async (data: FormData) => {
    const body = {
      className: text(data, "className"),
      classroomId: text(data, "classroomId") || null,
      weekday: Number(text(data, "weekday")),
      start: minutesOf(text(data, "start")),
      end: minutesOf(text(data, "end")),
    };
    // The first lesson can bring its own subject along.
    const subject = subjects.length ? { subjectId: text(data, "subjectId") } : { newSubject: text(data, "newSubject") };
    await call(
      slot
        ? api.PUT("/api/v1/schedule/slots/{id}", { params: { path: { id: slot.id } }, body: { ...body, ...subject, version: slot.version } })
        : api.POST("/api/v1/schedule/slots", { body: { ...body, ...subject, academicYear: term.year, semester: term.semester } }),
    );
    notify(t("class.scheduleSaved"));
    onSaved();
  };
  return (
    <Dialog title={t("class.teachingSchedule")} className="slot-dialog" onClose={onClose}>
      <Form className="dialog-form" onSubmit={save}>
        {({ busy, field }) => (
          <>
            {subjects.length ? (
              <SelectField label={t("class.lessonSubject")} name="subjectId" required defaultValue={slot?.subjectId ?? ""} error={field("subjectId")}>
                <option value="">{t("class.chooseASubject")}</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </SelectField>
            ) : (
              <TextField
                label={t("class.lessonSubject")}
                name="newSubject"
                required
                maxLength={80}
                placeholder={t("class.subjectNameExample")}
                error={field("newSubject") ?? field("name") ?? field("subjectId")}
              />
            )}
            {/* The list arrives after the dialog opens, and a select only reads its default value once. */}
            <SelectField
              key={classrooms.data ? "ready" : "loading"}
              label={t("class.studentRosterOptional")}
              name="classroomId"
              defaultValue={slot?.classroomId ?? ""}
              disabled={classrooms.loading}
              error={field("classroomId")}
            >
              <option value="">{t("class.notLinkedYet")}</option>
              {classrooms.data
                ?.filter((item) => item.academicYear === term.year)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {t("class.class")} {item.name}
                  </option>
                ))}
            </SelectField>
            <TextField
              label={t("class.classNameOnTheSchedule")}
              name="className"
              required
              maxLength={80}
              placeholder="4A"
              defaultValue={slot?.className}
              error={field("className")}
            />
            <SelectField label={t("class.weekday")} name="weekday" defaultValue={slot?.weekday ?? weekday} error={field("weekday")}>
              {[1, 2, 3, 4, 5, 6].map((weekday) => (
                <option key={weekday} value={weekday}>
                  {t(`weekday.${weekday}`)}
                </option>
              ))}
            </SelectField>
            <div className="time-pair">
              <TextField label={t("class.start")} name="start" type="time" required defaultValue={clock(slot?.start ?? 420)} error={field("start")} />
              <TextField label={t("class.end")} name="end" type="time" required defaultValue={clock(slot?.end ?? 480)} error={field("end")} />
            </div>
            <footer>
              <Dismiss disabled={busy} />
              <button className="btn btn-primary" disabled={busy || classrooms.loading}>
                {t("class.saveScheduleEntry")}
              </button>
            </footer>
          </>
        )}
      </Form>
    </Dialog>
  );
}
