"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { SelectField, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { CheckIcon, CopyIcon, ShuffleIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { divide, groupSizes, groupsOfSize, newSeed } from "../../classwork/draw";
import { SemesterOptions, useToday } from "../../classwork/shell";
import { semesterOf, termOf } from "../../classwork/term";
import { Projector } from "../../projector";
import type { Student } from "./toolkit";
import { useFrames } from "./use-frames";

type Classroom = Schemas["Classroom"];
type Book = Schemas["Gradebook"];

/** Final grades by student. They only decide who goes where and are never shown. */
const scoresOf = (book?: Book) => new Map(book?.grades.flatMap(({ studentId, rounded }) => (rounded === null ? [] : [[studentId, rounded] as const])));

export function GroupPanel({ classroom, students }: { classroom: Classroom; students: Student[] }) {
  const { t } = useI18n();
  const today = useToday();
  const [projecting, setProjecting] = useState(false);
  const [bySize, setBySize] = useState(false);
  const [number, setNumber] = useState(4);
  const [balanced, setBalanced] = useState(false);
  const [semester, setSemester] = useState(() => termOf(today).semester);
  const [subjectId, setSubjectId] = useState("");
  const [seed, setSeed] = useState(newSeed);
  const { frame, play } = useFrames<number>();
  const shuffling = frame !== undefined;

  const books = useLoad(balanced ? `${classroom.id}|${semester}` : null, () =>
    call(api.GET("/api/v1/classrooms/{id}/gradebooks/{semester}", { params: { path: { id: classroom.id, semester } } })).then(({ items }) => items),
  );
  const book = books.data?.find((item) => item.subject.id === subjectId);
  const wanted = bySize ? groupsOfSize(students.length, number) : number;
  const groups = useMemo(() => divide(students, wanted, frame ?? seed, balanced ? scoresOf(book) : undefined), [students, wanted, frame, seed, balanced, book]);

  const again = (
    <button type="button" className="btn btn-primary" disabled={shuffling} onClick={() => play(Array.from({ length: 9 }, newSeed), () => setSeed(newSeed()))}>
      <ShuffleIcon size={17} aria-hidden />
      {t(shuffling ? "class.shuffling" : "class.shuffleAgain")}
    </button>
  );
  return (
    <section className="tool-panel" aria-label={t("class.makeGroups2")}>
      <div className="toolbar">
        <SelectField label={t("class.groupBy")} value={bySize ? "size" : "count"} onChange={(event) => setBySize(event.target.value === "size")}>
          <option value="count">{t("class.numberOfGroups")}</option>
          <option value="size">{t("class.groupSize")}</option>
        </SelectField>
        <SelectField label={t(bySize ? "class.groupSize" : "class.numberOfGroups")} value={number} onChange={(event) => setNumber(Number(event.target.value))}>
          {groupSizes.map((size) => (
            <option key={size} value={size}>
              {size} {t(bySize ? "class.students" : "class.groups")}
            </option>
          ))}
        </SelectField>
        <SelectField label={t("class.groupingMethod")} value={balanced ? "BALANCED" : "RANDOM"} onChange={(event) => setBalanced(event.target.value === "BALANCED")}>
          <option value="RANDOM">{t("groupMode.RANDOM")}</option>
          <option value="BALANCED">{t("groupMode.BALANCED")}</option>
        </SelectField>
        {balanced && (
          <>
            <SelectField label={t("class.semester")} value={semester} onChange={(event) => setSemester(semesterOf(event.target.value) ?? 1)}>
              <SemesterOptions />
            </SelectField>
            <SelectField label={t("class.subject")} value={book?.subject.id ?? ""} disabled={!books.data?.length} onChange={(event) => setSubjectId(event.target.value)}>
              <option value="">{t("class.chooseASubjectDots")}</option>
              {books.data?.map((item) => (
                <option key={item.subject.id} value={item.subject.id}>
                  {item.subject.name}
                </option>
              ))}
            </SelectField>
          </>
        )}
      </div>
      {balanced && <BalanceNote classroom={classroom} students={students} books={books} book={book} />}
      {groups.length < wanted && (
        <p className="info-note" role="status">
          {t("class.thereAreOnly")} {students.length}
          {t("class.studentsSoTheyreSplitInto")} {groups.length} {t("class.groups2")}
        </p>
      )}
      <div className="tool-actions">
        {again}
        <CopyGroups classroom={classroom} groups={groups} disabled={shuffling} />
      </div>
      <Projector onActive={setProjecting} toolbar={projecting && again}>
        <p className="group-status" role="status">
          {t(shuffling ? "class.shuffling" : "class.groupsReady")}
        </p>
        <div className="groups" data-shuffling={shuffling}>
          {groups.map((members, index) => (
            <section key={index} className="group">
              <h3>{t("class.groupName", { number: index + 1 })}</h3>
              <ul>
                {members.map((student) => (
                  <li key={student.id}>{student.name}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Projector>
    </section>
  );
}

type NoteProps = { classroom: Classroom; students: Student[]; books: ReturnType<typeof useLoad<Book[]>>; book?: Book };

function BalanceNote({ classroom, students, books, book }: NoteProps) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const scores = scoresOf(book);
  const without = students.filter((student) => !scores.has(student.id)).length;
  const note = !books.data
    ? books.loading && t("class.loadingSubjects")
    : books.data.length === 0
      ? `${t("class.theresNoGradebookForThisSemester")} ${classroom.name}${t("class.groupsAreRandomForNowChooseRandom")}`
      : !book
        ? t("class.chooseASubjectToBalanceTheGroups")
        : without === students.length
          ? t("class.thisSubjectHasNoFinalGradesYet")
          : without > 0 && `${without} ${t("class.studentsHaveNoFinalGradeAndWere")}`;
  return (
    <>
      <p className="info-note">{t("class.gradesAreUsedPrivatelyToBalanceGroups")}</p>
      {books.error && (
        <p className="field-error" role="alert">
          {errorText(books.error)} {t("class.youCanStillChooseRandom")}
        </p>
      )}
      {note && (
        <p className="info-note" role="status">
          {note}
        </p>
      )}
    </>
  );
}

function CopyGroups({ classroom, groups, disabled }: { classroom: Classroom; groups: Student[][]; disabled: boolean }) {
  const { t } = useI18n();
  const [state, setState] = useState<"done" | "blocked">();
  useEffect(() => {
    if (!state) return;
    const timer = setTimeout(() => setState(undefined), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  const copy = () => {
    const blocks = groups.map((members, index) =>
      [`${t("class.groupName", { number: index + 1 })} (${t("class.studentCount", { count: members.length })})`, ...members.map(({ name }, place) => `${place + 1}. ${name}`)].join(
        "\n",
      ),
    );
    const text = [`${t("class.groupList")} — ${t("class.class")} ${classroom.name}`, ...blocks].join("\n\n");
    navigator.clipboard.writeText(text).then(
      () => setState("done"),
      () => setState("blocked"),
    );
  };
  return (
    <>
      <button type="button" className="btn" disabled={disabled} onClick={copy}>
        {state === "done" ? <CheckIcon size={17} aria-hidden /> : <CopyIcon size={17} aria-hidden />}
        {t(state === "done" ? "class.copied" : "class.copyGroupList")}
      </button>
      <span className="copy-status" role="status">
        {state === "blocked" && t("class.theBrowserBlockedCopyingCopyTheList")}
      </span>
    </>
  );
}
