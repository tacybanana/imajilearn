"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { SelectField, useI18n, useLoad } from "@imajilearn/ui";
import { DicesIcon, ShuffleIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import { ClassPage, classYear, loadClassrooms, Problem, useToday } from "../../classwork/shell";
import { Skeleton } from "../../skeleton";
import { GroupPanel } from "./group-panel";
import { PickPanel } from "./pick-panel";

type Classroom = Schemas["Classroom"];
export type Student = Pick<Schemas["Student"], "id" | "name">;

const loadStudents = (id: string) => call(api.GET("/api/v1/classrooms/{id}", { params: { path: { id } } })).then(({ students }) => students.filter((student) => !student.leftOn));

type FrameProps = { title: string; classroomId?: string; children: ReactNode };

/** The PWA puts another frame around the same tools. */
export function Toolkit({ startClass, Frame = ClassPage }: { startClass?: string; Frame?: ComponentType<FrameProps> }) {
  const { t } = useI18n();
  const [classId, setClassId] = useState(startClass);
  const [presentOnly, setPresentOnly] = useState(false);
  const list = useLoad("classrooms", loadClassrooms);
  const classroom = list.data?.find((item) => item.id === classId) ?? list.data?.[0];
  const roster = useLoad(classroom?.id ?? null, () => loadStudents(classroom!.id));
  const failed = list.error ? list : roster.error ? roster : undefined;
  return (
    <Frame title={t("class.classroomToolkit")} classroomId={classroom?.id}>
      <div className="toolkit">
        {failed?.error ? (
          <Problem error={failed.error} retry={failed.reload} />
        ) : !list.data || (classroom && !roster.data) ? (
          <Skeleton label={t("class.loadingClasses")} />
        ) : !classroom || !roster.data ? (
          <Empty title={t("class.noClassesYet")} text={t("class.createAClassAndAddStudentsTo")} />
        ) : (
          <>
            <div className="toolbar">
              <SelectField label={t("class.class")} value={classroom.id} onChange={(event) => setClassId(event.target.value)}>
                {list.data.map((item) => (
                  <option key={item.id} value={item.id}>
                    {t("class.class")} {item.name} ({classYear(item)})
                  </option>
                ))}
              </SelectField>
              {roster.data.length >= 2 && (
                <label className="present-toggle">
                  <input type="checkbox" checked={presentOnly} onChange={(event) => setPresentOnly(event.target.checked)} />
                  <span>{t("class.onlyStudentsPresentToday")}</span>
                </label>
              )}
            </div>
            {roster.data.length < 2 ? (
              <Empty title={t("class.tooFewStudents")} text={t("class.classHasActiveStudentsTheToolkitNeeds", { name: classroom.name, count: roster.data.length })} />
            ) : presentOnly ? (
              <PresentTools classroom={classroom} roster={roster.data} />
            ) : (
              <Tools classroom={classroom} students={roster.data} />
            )}
          </>
        )}
      </div>
    </Frame>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  const { t } = useI18n();
  return (
    <div className="empty">
      <ShuffleIcon size={34} aria-hidden />
      <h3>{title}</h3>
      <p>{text}</p>
      <Link className="btn btn-primary" href="/kelas">
        {t("class.openClassesAndStudentRosters")}
      </Link>
    </div>
  );
}

/** Keeps the students marked present today. Without a sheet for today everyone stays in. */
function PresentTools({ classroom, roster }: { classroom: Classroom; roster: Student[] }) {
  const { t } = useI18n();
  const day = useToday();
  const sheet = useLoad(`${classroom.id}|${day}`, () => call(api.GET("/api/v1/classrooms/{id}/attendance/{day}", { params: { path: { id: classroom.id, day } } })));
  const recorded = (sheet.data?.version ?? 0) > 0;
  const students = useMemo(() => {
    const present = new Set(sheet.data?.marks.filter((mark) => mark.status === "H").map((mark) => mark.studentId));
    return recorded ? roster.filter((student) => present.has(student.id)) : roster;
  }, [roster, recorded, sheet.data]);
  if (!sheet.data) return sheet.error ? <Problem error={sheet.error} retry={sheet.reload} /> : <Skeleton label={t("class.loadingTodaysAttendance2")} />;
  return (
    <>
      <p className="info-note present-note" role="status">
        {recorded
          ? t("class.showingStudentsPresentTodayAbsent", { count: students.length, absent: roster.length - students.length })
          : t("class.todaysAttendanceHasntBeenRecorded")}
      </p>
      {students.length < 2 ? (
        <div className="banner is-info" role="status">
          <span>
            {t("class.fewerThan2StudentsArePresent")}
            {students.length} {t("class.presentTurnOffOnlyStudentsPresentToday")}
          </span>
          <Link className="btn" href={`/kelas?kelas=${classroom.id}&tab=absensi`}>
            {t("class.openAttendance")}
          </Link>
        </div>
      ) : (
        <Tools classroom={classroom} students={students} />
      )}
    </>
  );
}

const tools = [
  { id: "pick", label: "class.pickAStudentAtRandom", Icon: DicesIcon },
  { id: "group", label: "class.makeGroups", Icon: UsersIcon },
] as const;

function Tools({ classroom, students }: { classroom: Classroom; students: Student[] }) {
  const { t } = useI18n();
  const [tool, setTool] = useState<"pick" | "group">("pick");
  return (
    <>
      <div className="tool-tabs" role="tablist" aria-label={t("class.classroomTools")}>
        {tools.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tool-${id}`}
            aria-selected={tool === id}
            aria-controls="tool-panel"
            className={tool === id ? "is-on" : undefined}
            onClick={() => setTool(id)}
          >
            <Icon size={18} aria-hidden />
            {t(label)}
          </button>
        ))}
      </div>
      <div id="tool-panel" role="tabpanel" aria-labelledby={`tool-${tool}`}>
        {tool === "pick" ? (
          <PickPanel key={classroom.id} classroomId={classroom.id} students={students} />
        ) : (
          <GroupPanel key={classroom.id} classroom={classroom} students={students} />
        )}
      </div>
    </>
  );
}
