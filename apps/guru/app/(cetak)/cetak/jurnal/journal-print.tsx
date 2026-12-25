"use client";

import type { Schemas } from "@imajilearn/api-client";
import { dayText, useAccount, useI18n } from "@imajilearn/ui";
import { clock } from "@imajilearn/ui/official";
import { JournalFilters, useJournal, type JournalStart } from "../../../classwork/journal-filter";
import { Problem } from "../../../classwork/shell";
import { termOf } from "../../../classwork/term";
import { Skeleton } from "../../../skeleton";
import { Paper, PrintBar, useTermText } from "../../paper";
import { Nothing } from "../mini-rapor/mini-reports";

const longDay = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;
const presence = (counts: Schemas["Presence"] | null) => (counts ? `H ${counts.H} · S ${counts.S} · I ${counts.I} · A ${counts.A}` : "—");

export function JournalPrint({ start }: { start: JournalStart }) {
  const { t, lang } = useI18n();
  const { me } = useAccount();
  const termText = useTermText();
  const filter = useJournal(start);
  const { month, classrooms, classroomId, subjects, subjectId, state } = filter;
  const logs = state.data?.logs ?? [];
  const back = `/jurnal?${filter.query}`;
  const term = termOf(`${month}-01`);
  const className = classrooms.find((item) => item.id === classroomId)?.name;
  const subjectName = subjects.find((item) => item.id === subjectId)?.name;
  return (
    <>
      <PrintBar back={back} backLabel={t("print.backToTeachingJournal")} ready={logs.length > 0}>
        <JournalFilters filter={filter} />
      </PrintBar>
      {!state.data ? (
        state.error ? (
          <Problem error={state.error} retry={state.reload} />
        ) : (
          <div className="print-loading">
            <Skeleton label={t("print.preparingTheTeachingJournal")} />
          </div>
        )
      ) : logs.length === 0 ? (
        <Nothing title={t("print.noJournalEntriesMatchTheseFilters")} href={back} action={t("print.backToTeachingJournal")} />
      ) : (
        <div className="papers">
          <Paper
            landscape
            title={t("print.teachingJournal")}
            signer={t("print.principal")}
            facts={[
              [t("print.teacher"), me.name],
              [t("class.month"), dayText(month, lang, { month: "long", year: "numeric" })],
              [t("print.schoolYear"), termText(term.year, term.semester)],
              [t("print.classSubject"), `${className ? `${t("class.class")} ${className}` : t("class.allClasses")} / ${subjectName ?? t("class.allSubjects")}`],
            ]}
          >
            <table className="paper-table">
              <thead>
                <tr>
                  <th scope="col" className="is-center">
                    {t("class.no")}
                  </th>
                  <th scope="col">{t("class.date")}</th>
                  <th scope="col">{t("print.time")}</th>
                  <th scope="col">{t("class.class")}</th>
                  <th scope="col">{t("class.lessonSubject")}</th>
                  <th scope="col">{t("print.topicLearningObjective")}</th>
                  <th scope="col">{t("class.status")}</th>
                  <th scope="col">{t("print.sessionNotes")}</th>
                  <th scope="col">{t("print.reflection")}</th>
                  <th scope="col">{t("print.attendance")}</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log, index) => (
                  <tr key={log.id}>
                    <td className="is-center">{index + 1}</td>
                    <td>{dayText(log.day, lang, longDay)}</td>
                    <td>
                      {clock(log.start)}–{clock(log.end)}
                    </td>
                    <td>{log.className}</td>
                    <td>{log.subject}</td>
                    <td>{log.topic || "—"}</td>
                    <td>
                      {t(`logStatus.${log.status}`)}
                      {log.reason && `: ${log.reason}`}
                    </td>
                    <td>{log.implementation || "—"}</td>
                    <td>{log.reflection || "—"}</td>
                    <td>{presence(log.presence)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Paper>
        </div>
      )}
    </>
  );
}
