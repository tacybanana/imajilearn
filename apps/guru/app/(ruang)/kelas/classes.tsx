"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { download, Ready, SelectField, useAction, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { ArrowRightIcon, BookOpenCheckIcon, FileSpreadsheetIcon, PencilLineIcon, PlusIcon, Trash2Icon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { studentLimit } from "../../classwork/roster";
import { ClassPage, classYear, loadClassrooms, Problem, SemesterOptions, useToday } from "../../classwork/shell";
import { semesterOf, termOf, yearIsValid, type Semester } from "../../classwork/term";
import { useNotify } from "../../notify";
import { Skeleton } from "../../skeleton";
import { AttendanceTab } from "./attendance-tab";
import { ClassDialog, DeleteClass } from "./class-dialogs";
import { NotesTab } from "./notes-tab";
import { Roster } from "./roster-tab";

type Classroom = Schemas["Classroom"];
type Detail = Schemas["ClassroomDetail"];

const tabs = [
  { id: "siswa", label: "class.studentRoster" },
  { id: "absensi", label: "class.attendanceSummary" },
  { id: "catatan", label: "class.notesP5" },
];

export function Classes({ startId, startTab }: { startId?: string; startTab?: string }) {
  const { t } = useI18n();
  const list = useLoad("classrooms", loadClassrooms);
  const { year: thisYear, semester: thisSemester } = termOf(useToday());
  const [openId, setOpenId] = useState(startId);
  const [semester, setSemester] = useState<Semester>(thisSemester);
  // Until someone picks a year, the list follows the class that is open.
  const [year, setYear] = useState<string>();
  const [creating, setCreating] = useState(false);

  const items = list.data ?? [];
  const open = items.find((item) => item.id === openId) ?? items.find((item) => item.academicYear === thisYear) ?? items[0];
  const shownYear = year ?? String(open?.academicYear ?? thisYear);
  const everyYear = shownYear === "all" || !yearIsValid(shownYear);
  const visible = everyYear ? items : items.filter((item) => item.academicYear === Number(shownYear));
  const show = (id?: string) => {
    setOpenId(id);
    setYear(undefined);
    list.reload();
  };

  const add = (label: string) => (
    <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
      <PlusIcon size={18} aria-hidden />
      {t(label)}
    </button>
  );

  return (
    <ClassPage title={t("class.classesGrades")} actions={add("class.addClass")} classroomId={open?.id} semester={semester}>
      <Link href="/kelas/presensi-resmi" className="btn">
        Presensi Kelas Resmi
      </Link>
      <Ready state={list} loading={<Skeleton kind="schedule-page" label={t("class.loadingClasses")} />}>
        {() => (
          <>
            <YearFilter years={items.map((item) => item.academicYear).concat(thisYear)} value={shownYear} onChange={setYear} />
            {items.length === 0 ? (
              <div className="empty">
                <UsersIcon size={36} aria-hidden />
                <h2>{t("class.noClassesYet")}</h2>
                <p>{t("class.createYourFirstClassToAddStudentsAndOpenAGradebookFor")}</p>
                {add("class.addYourFirstClass")}
              </div>
            ) : (
              <div className="classes">
                <section aria-label={t("class.classes")} className="class-list">
                  {visible.length === 0 && (
                    <div className="card">
                      <p className="strong">{t("class.noClassesForSchoolYear", { year: shownYear, nextYear: Number(shownYear) + 1 })}.</p>
                      <div className="button-row">
                        <button type="button" className="btn" onClick={() => setYear("all")}>
                          {t("class.showAllYears")}
                        </button>
                        {add("class.createClass")}
                      </div>
                    </div>
                  )}
                  {visible.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={item.id === open?.id ? "class-item is-selected" : "class-item"}
                      aria-pressed={item.id === open?.id}
                      onClick={() => {
                        setYear(shownYear);
                        setOpenId(item.id);
                      }}
                    >
                      <span className="class-item-info">
                        <strong>
                          {t("class.class")} {item.name}
                        </strong>
                        <span>
                          {t("class.grade")} {item.grade} {t("class.schoolYear")} {classYear(item)}
                        </span>
                      </span>
                      <span className="pill is-empty num">{t("class.studentCount", { count: item.studentCount })}</span>
                    </button>
                  ))}
                </section>
                <section aria-label={t("class.classDetails")} className="card">
                  {open && (
                    <OpenClass key={open.id} classroom={open} startTab={startTab} semester={semester} onSemester={setSemester} onChange={list.reload} onDeleted={() => show()} />
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </Ready>
      {creating && (
        <ClassDialog
          year={yearIsValid(shownYear) ? Number(shownYear) : thisYear}
          onClose={() => setCreating(false)}
          onSaved={(created) => {
            setCreating(false);
            show(created.id);
          }}
        />
      )}
    </ClassPage>
  );
}

function YearFilter({ years, value, onChange }: { years: number[]; value: string; onChange: (year: string) => void }) {
  const { t } = useI18n();
  const all = value === "all";
  const choices = [...new Set(years)].sort((a, b) => b - a);
  return (
    <div className="toolbar">
      <label className="field">
        {t("class.schoolYearLabel")}
        <span className="year-pair">
          <input
            className="input"
            type="number"
            min={2000}
            max={2100}
            disabled={all}
            aria-label={t("class.schoolYearStart")}
            value={all ? "" : value}
            onChange={(event) => onChange(event.target.value)}
          />
          <span>/ {yearIsValid(value) ? Number(value) + 1 : "..."}</span>
        </span>
      </label>
      {choices.length > 1 && (
        <SelectField label={t("class.chooseYear")} value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="all">{t("class.allSchoolYears")}</option>
          {choices.map((year) => (
            <option key={year} value={year}>
              {year}/{year + 1}
            </option>
          ))}
        </SelectField>
      )}
    </div>
  );
}

type OpenProps = { classroom: Classroom; startTab?: string; semester: Semester; onSemester: (semester: Semester) => void; onChange: () => void; onDeleted: () => void };

function OpenClass({ classroom, startTab, semester, onSemester, onChange, onDeleted }: OpenProps) {
  const { t } = useI18n();
  const state = useLoad(classroom.id, () => call(api.GET("/api/v1/classrooms/{id}", { params: { path: { id: classroom.id } } })));
  const changed = () => {
    state.reload();
    onChange();
  };
  if (state.error && !state.data) return <Problem error={state.error} retry={state.reload} />;
  if (!state.data) return <Skeleton label={t("class.loadingClassDetails")} />;
  return (
    <>
      <ClassHead detail={state.data} onChanged={changed} onDeleted={onDeleted} />
      <ExportBar detail={state.data} semester={semester} onSemester={onSemester} />
      <ClassTabs detail={state.data} startTab={startTab} semester={semester} onChanged={changed} />
    </>
  );
}

function ClassHead({ detail, onChanged, onDeleted }: { detail: Detail; onChanged: () => void; onDeleted: () => void }) {
  const { t } = useI18n();
  const [dialog, setDialog] = useState<"edit" | "delete">();
  const close = () => setDialog(undefined);
  const active = detail.students.filter((student) => !student.leftOn).length;
  return (
    <div className="class-detail-head">
      <div className="class-detail-title">
        <h2>
          {t("class.class")} {detail.name}
        </h2>
        <div className="class-detail-meta">
          <span>
            {t("class.class")} {detail.grade} SD
          </span>
          <span>
            {t("class.yearShort")} {classYear(detail)}
          </span>
          <span className="num">{t("class.studentsInClass", { count: active, total: detail.students.length, limit: studentLimit })}</span>
        </div>
      </div>
      <div className="button-row">
        <button type="button" className="btn" onClick={() => setDialog("edit")}>
          <PencilLineIcon size={16} aria-hidden />
          {t("class.editClass")}
        </button>
        <button type="button" className="btn btn-danger" onClick={() => setDialog("delete")}>
          <Trash2Icon size={16} aria-hidden />
          {t("class.deleteClass")}
        </button>
      </div>
      {dialog === "edit" && (
        <ClassDialog
          detail={detail}
          year={detail.academicYear}
          onClose={close}
          onSaved={() => {
            close();
            onChanged();
          }}
        />
      )}
      {dialog === "delete" && <DeleteClass detail={detail} onClose={close} onDeleted={onDeleted} />}
    </div>
  );
}

function ExportBar({ detail, semester, onSemester }: { detail: Detail; semester: Semester; onSemester: (semester: Semester) => void }) {
  const { t } = useI18n();
  const notify = useNotify();
  const errorText = useErrorText();
  const { run, busy, error } = useAction();
  const save = () => run(() => download(`/api/v1/classrooms/${detail.id}/gradebooks/${semester}/export`)).then((ok) => ok && notify(t("class.classExcelFileDownloaded")));
  return (
    <div className="export-bar">
      <SelectField label={t("class.semester")} value={semester} onChange={(event) => onSemester(semesterOf(event.target.value) ?? 1)}>
        <SemesterOptions />
      </SelectField>
      <button type="button" className="btn" disabled={busy} onClick={save}>
        <FileSpreadsheetIcon size={17} aria-hidden />
        {t(busy ? "class.preparing" : "class.downloadClassExcelXlsx")}
      </button>
      <Link className="btn btn-primary" href={`/nilai?kelas=${detail.id}&semester=${semester}`}>
        <BookOpenCheckIcon size={17} aria-hidden />
        {t("class.openGradebook")}
        <ArrowRightIcon size={16} aria-hidden />
      </Link>
      {error && (
        <p className="field-error" role="alert">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}

function ClassTabs({ detail, startTab, semester, onChanged }: { detail: Detail; startTab?: string; semester: Semester; onChanged: () => void }) {
  const { t } = useI18n();
  const [tab, setTab] = useState(tabs.some(({ id }) => id === startTab) ? startTab! : "siswa");
  return (
    <>
      <div className="class-tabs" role="tablist" aria-label={t("class.classSections")}>
        {tabs.map(({ id, label }) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="class-panel" onClick={() => setTab(id)}>
            {t(label)}
          </button>
        ))}
      </div>
      <div id="class-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "siswa" && <Roster detail={detail} semester={semester} onChanged={onChanged} />}
        {tab === "absensi" && <AttendanceTab classroom={detail} />}
        {tab === "catatan" && <NotesTab classroom={detail} />}
      </div>
    </>
  );
}
