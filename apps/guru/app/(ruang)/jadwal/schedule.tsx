"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { SelectField, useI18n, useLoad } from "@imajilearn/ui";
import { clock } from "@imajilearn/ui/official";
import { ClockIcon, FolderCogIcon, NotebookPenIcon, PencilLineIcon, PlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SessionSheet } from "../../classwork/session-sheet";
import { loadSubjects, Problem, useToday } from "../../classwork/shell";
import { SubjectManager } from "../../classwork/subjects";
import { semesterOf, termOf, yearIsValid, type Term } from "../../classwork/term";
import { Mascot } from "../../mascot";
import { AskDelete, useNotify } from "../../notify";
import { Skeleton } from "../../skeleton";
import { SlotDialog } from "./slot-dialog";

type Slot = Schemas["Slot"];

export const weekdays = [1, 2, 3, 4, 5, 6];

/** The last day up to today that falls on a weekday, which is the lesson someone most likely wants to record. */
export function lastDayOn(weekday: number, today: string) {
  const day = new Date(today);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() - weekday + 7) % 7));
  return day.toISOString().slice(0, 10);
}

export function Schedule({ startNew }: { startNew: boolean }) {
  const { t } = useI18n();
  const today = useToday();
  const thisTerm = termOf(today);
  const [year, setYear] = useState(String(thisTerm.year));
  const [semester, setSemester] = useState(thisTerm.semester);
  const [editing, setEditing] = useState<{ slot?: Slot } | undefined>(startNew ? {} : undefined);
  const [removing, setRemoving] = useState<Slot>();
  const [teaching, setTeaching] = useState<Slot>();
  const [managing, setManaging] = useState(false);

  const term: Term | undefined = yearIsValid(year) ? { year: Number(year), semester } : undefined;
  const subjects = useLoad("subjects", loadSubjects);
  const slots = useLoad(term ? `${year}-${semester}` : null, () => call(api.GET("/api/v1/schedule", { params: { query: term! } })).then(({ items }) => items));

  // The home page opens this page with ?baru=1. A reload must not open the form again.
  useEffect(() => {
    if (startNew) window.history.replaceState(null, "", "/jadwal");
  }, [startNew]);

  if (!subjects.data) {
    return subjects.error ? <Problem error={subjects.error} retry={subjects.reload} /> : <Skeleton kind="schedule-page" label={t("class.loadingSchedule")} />;
  }
  return (
    <>
      <div className="schedule">
        <div className="schedule-head">
          <h1>{t("class.teachingSchedule")}</h1>
          <div className="schedule-actions">
            <button type="button" className="btn btn-primary" disabled={!slots.data} onClick={() => setEditing({})}>
              <PlusIcon size={20} aria-hidden />
              {t("class.addScheduleEntry")}
            </button>
            <Mascot kind="book" />
          </div>
        </div>
        <div className="schedule-filters">
          <label className="field">
            {t("class.schoolYearLabel")}
            <span className="year-pair">
              <input
                className="input"
                type="number"
                min={2000}
                max={2100}
                required
                aria-label={t("class.schoolYearStart")}
                value={year}
                onChange={(event) => setYear(event.target.value)}
              />
              <span>/ {term ? term.year + 1 : "..."}</span>
            </span>
          </label>
          <SelectField label={t("class.semester")} value={semester} onChange={(event) => setSemester(semesterOf(event.target.value) ?? 1)}>
            <option value="1">{t("class.odd")}</option>
            <option value="2">{t("class.even")}</option>
          </SelectField>
          <button type="button" className="schedule-subjects" onClick={() => setManaging(true)}>
            <FolderCogIcon size={18} aria-hidden />
            {t("class.manageSubjects")}
          </button>
        </div>
        {!term ? (
          <p className="field-error" role="alert">
            {t("class.enterASchoolYearFrom2000To")}
          </p>
        ) : slots.data ? (
          <Days slots={slots.data} onEdit={(slot) => setEditing({ slot })} onDelete={setRemoving} onStart={setTeaching} />
        ) : slots.error ? (
          <Problem error={slots.error} retry={slots.reload} />
        ) : (
          <Skeleton kind="schedule-days" label={t("class.loadingSemester")} />
        )}
        {editing && slots.data && term && (
          <SlotDialog
            term={term}
            slot={editing.slot}
            subjects={subjects.data}
            onClose={() => setEditing(undefined)}
            onSaved={() => {
              setEditing(undefined);
              slots.reload();
              subjects.reload();
            }}
          />
        )}
        {removing && <DeleteSlot slot={removing} onClose={() => setRemoving(undefined)} onDeleted={slots.reload} />}
        {managing && (
          <SubjectManager
            subjects={subjects.data}
            onChange={() => {
              subjects.reload();
              slots.reload();
            }}
            onClose={() => setManaging(false)}
          />
        )}
      </div>
      {teaching && <SessionSheet lesson={teaching} day={lastDayOn(teaching.weekday, today)} onClose={() => setTeaching(undefined)} onChanged={slots.reload} />}
    </>
  );
}

type DaysProps = { slots: Slot[]; onEdit: (slot: Slot) => void; onDelete: (slot: Slot) => void; onStart: (slot: Slot) => void };

function Days({ slots, onEdit, onDelete, onStart }: DaysProps) {
  const { t } = useI18n();
  if (slots.length === 0) {
    return (
      <div className="schedule-empty">
        <Mascot kind="correction" mood="calm" />
        <h2>{t("class.noScheduleEntriesForThisSemester")}</h2>
      </div>
    );
  }
  return (
    <div className="schedule-days">
      {weekdays
        .filter((weekday) => slots.some((slot) => slot.weekday === weekday))
        .map((weekday) => (
          <section className="schedule-day" key={weekday}>
            <h2>{t(`weekday.${weekday}`)}</h2>
            {slots
              .filter((slot) => slot.weekday === weekday)
              .map((slot) => {
                const at = { day: t(`weekday.${weekday}`), time: clock(slot.start) };
                return (
                  <article className="schedule-slot" key={slot.id}>
                    <p>
                      <ClockIcon size={17} aria-hidden />
                      {clock(slot.start)}–{clock(slot.end)}
                    </p>
                    <Link href={`/buat-media?folder=${slot.subjectId}#materi`}>{slot.subject}</Link>
                    <span>
                      {t("class.class")} {slot.className}
                      {slot.classroomId && <small className="schedule-linked"> {t("class.linkedToAStudentRoster")}</small>}
                    </span>
                    <div>
                      <button type="button" className="icon-btn" aria-label={t("class.editScheduleAt", at)} title={t("class.editScheduleEntry")} onClick={() => onEdit(slot)}>
                        <PencilLineIcon size={18} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="icon-btn is-danger"
                        aria-label={t("class.deleteScheduleAt", at)}
                        title={t("class.deleteScheduleEntry")}
                        onClick={() => onDelete(slot)}
                      >
                        <Trash2Icon size={18} aria-hidden />
                      </button>
                    </div>
                    <button type="button" className="schedule-start" onClick={() => onStart(slot)}>
                      <NotebookPenIcon size={17} aria-hidden />
                      {t("class.startClass")}
                    </button>
                  </article>
                );
              })}
          </section>
        ))}
    </div>
  );
}

export function DeleteSlot({ slot, onClose, onDeleted }: { slot: Slot; onClose: () => void; onDeleted: () => void }) {
  const { t } = useI18n();
  const notify = useNotify();
  return (
    <AskDelete
      title={t("class.deleteThisTeachingSession")}
      body={
        <p>
          {t(`weekday.${slot.weekday}`)}, {clock(slot.start)}–{clock(slot.end)} {t("class.dotClass")} {slot.className}
        </p>
      }
      action={t("class.deleteScheduleEntry")}
      onClose={onClose}
      onConfirm={async () => {
        await call(api.DELETE("/api/v1/schedule/slots/{id}", { params: { path: { id: slot.id }, query: { version: slot.version } } }));
        notify(t("class.scheduleEntryDeleted"), "delete");
        onDeleted();
      }}
    />
  );
}
