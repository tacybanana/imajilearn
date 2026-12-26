"use client";

import { DeleteSlot, lastDayOn, weekdays } from "@guru/(ruang)/jadwal/schedule";
import { SlotDialog } from "@guru/(ruang)/jadwal/slot-dialog";
import { SessionSheet } from "@guru/classwork/session-sheet";
import { loadSubjects, Problem, useToday } from "@guru/classwork/shell";
import { SubjectManager } from "@guru/classwork/subjects";
import { semesterOf, termOf, yearIsValid, type Term } from "@guru/classwork/term";
import { Mascot } from "@guru/mascot";
import { Skeleton } from "@guru/skeleton";
import { api, call, type Schemas } from "@imajilearn/api-client";
import { SelectField, TextField, useI18n, useLoad } from "@imajilearn/ui";
import { clock } from "@imajilearn/ui/official";
import { Clock3Icon, FolderCogIcon, PencilLineIcon, PlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AgendaLinks, LessonActions } from "../lesson";
import { PageTitle } from "../shell";
import "./schedule.css";

type Slot = Schemas["Slot"];
type Open = { type: "edit"; slot?: Slot } | { type: "delete" | "teach"; slot: Slot } | { type: "subjects" };

/** Which lessons have a journal entry. Without this list only the badges are missing. */
const loadRecorded = (month: string) =>
  call(api.GET("/api/v1/journal", { params: { query: { month } } })).then(
    ({ logs }) => new Set(logs.map((log) => `${log.slotId}|${log.day}`)),
    () => new Set<string>(),
  );

export function Schedule() {
  const { t } = useI18n();
  const today = useToday();
  const thisTerm = termOf(today);
  const [year, setYear] = useState(String(thisTerm.year));
  const [semester, setSemester] = useState(thisTerm.semester);
  // Nobody teaches on Sunday, so that day opens on Monday.
  const [weekday, setWeekday] = useState(() => new Date(today).getUTCDay() || 1);
  const [open, setOpen] = useState<Open>();
  const term: Term | undefined = yearIsValid(year) ? { year: Number(year), semester } : undefined;
  const subjects = useLoad("subjects", loadSubjects);
  const slots = useLoad(term ? `${year}-${semester}` : null, () => call(api.GET("/api/v1/schedule", { params: { query: term! } })).then(({ items }) => items));
  const day = lastDayOn(weekday, today);
  const recorded = useLoad(day.slice(0, 7), () => loadRecorded(day.slice(0, 7)));
  const current = term?.year === thisTerm.year && semester === thisTerm.semester;
  const lessons = slots.data?.filter((slot) => slot.weekday === weekday) ?? [];
  const failed = slots.error ? slots : subjects.error ? subjects : undefined;
  const ready = slots.data && subjects.data;
  const close = () => setOpen(undefined);
  const reload = () => {
    slots.reload();
    subjects.reload();
  };
  return (
    <>
      <PageTitle title={t("pwa.schedule")}>
        <div className="mobile-actions">
          <button
            type="button"
            className="icon-btn"
            disabled={!subjects.data}
            aria-label={t("pwa.manageSubjects")}
            title={t("pwa.manageSubjects")}
            onClick={() => setOpen({ type: "subjects" })}
          >
            <FolderCogIcon size={21} aria-hidden />
          </button>
          <button type="button" className="icon-btn is-add" disabled={!ready || !term} aria-label={t("pwa.addLesson")} onClick={() => setOpen({ type: "edit" })}>
            <PlusIcon size={24} aria-hidden />
          </button>
        </div>
      </PageTitle>
      <div className="field-pair">
        <TextField label={t("pwa.academicYear")} type="number" min={2000} max={2100} value={year} onChange={(event) => setYear(event.target.value)} />
        <SelectField label={t("pwa.semester")} value={semester} onChange={(event) => setSemester(semesterOf(event.target.value) ?? 1)}>
          <option value="1">{t("pwa.firstSemester")}</option>
          <option value="2">{t("pwa.secondSemester")}</option>
        </SelectField>
      </div>
      <div className="week-days" role="group" aria-label={t("pwa.chooseDay")}>
        {weekdays.map((value) => (
          <button key={value} type="button" aria-pressed={weekday === value} aria-label={t(`weekday.${value}`)} onClick={() => setWeekday(value)}>
            {t(`weekday.${value}`).slice(0, 3)}
          </button>
        ))}
      </div>
      <AgendaLinks />
      {!term ? (
        <p className="field-error" role="alert">
          {t("pwa.yearRange")}
        </p>
      ) : !ready ? (
        failed?.error ? (
          <Problem error={failed.error} retry={reload} />
        ) : (
          <Skeleton kind="schedule" label={t("pwa.loadingSchedule")} />
        )
      ) : lessons.length === 0 ? (
        <div className="mobile-empty">
          <Mascot kind="correction" />
          <h2>{t("pwa.noScheduleToday")}</h2>
        </div>
      ) : (
        <div className="mobile-lessons">
          {lessons.map((slot) => (
            <article key={slot.id}>
              <div className="mobile-lesson-time">
                <Clock3Icon size={16} aria-hidden />
                <strong>{clock(slot.start)}</strong>
                <small>{clock(slot.end)}</small>
              </div>
              <div className="mobile-lesson">
                <span>{t("pwa.className", { name: slot.className })}</span>
                <h3>{slot.subject}</h3>
                <Link className="text-link" href={`/materi?folder=${slot.subjectId}`}>
                  {t("pwa.openMaterials")}
                </Link>
                {current && recorded.data && <LessonActions slot={slot} recorded={recorded.data.has(`${slot.id}|${day}`)} onOpen={() => setOpen({ type: "teach", slot })} />}
                <div className="mobile-lesson-tools">
                  <button type="button" className="icon-btn" aria-label={t("pwa.editLessonAt", { time: clock(slot.start) })} onClick={() => setOpen({ type: "edit", slot })}>
                    <PencilLineIcon size={18} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="icon-btn is-danger"
                    aria-label={t("pwa.deleteLessonAt", { time: clock(slot.start) })}
                    onClick={() => setOpen({ type: "delete", slot })}
                  >
                    <Trash2Icon size={18} aria-hidden />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {open?.type === "subjects" && subjects.data && <SubjectManager subjects={subjects.data} onChange={reload} onClose={close} />}
      {open?.type === "edit" && term && subjects.data && (
        <SlotDialog
          term={term}
          weekday={weekday}
          slot={open.slot}
          subjects={subjects.data}
          onClose={close}
          onSaved={() => {
            close();
            reload();
          }}
        />
      )}
      {open?.type === "delete" && <DeleteSlot slot={open.slot} onClose={close} onDeleted={reload} />}
      {open?.type === "teach" && <SessionSheet lesson={open.slot} day={day} onClose={close} onChanged={recorded.reload} />}
    </>
  );
}
