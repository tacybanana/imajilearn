"use client";

import { useI18n, useLoad } from "@imajilearn/ui";
import { CircleCheckIcon, PencilLineIcon, QrCodeIcon, RefreshCwIcon, TriangleAlertIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Problem } from "../../classwork/shell";
import { Skeleton } from "../../skeleton";
import { AnalysisList } from "./analysis";
import { Grading } from "./grading";
import { api, call, useRequest, type Schemas } from "./shared";
import { AssignmentPills } from "./work";

type Detail = Schemas["AssignmentDetail"];
type Row = Schemas["AssignmentRow"];
type Submission = Schemas["Submission"];

const pollEvery = 10_000;

type Props = { classroomId: string; assignment: Schemas["Assignment"]; onQr: () => void; reload: () => void };

/** Follows a class while it works: the table reloads itself as long as the page is on screen. */
export function Progress({ classroomId, assignment, onQr, reload }: Props) {
  const { t, lang } = useI18n();
  const path = { id: classroomId, assignmentId: assignment.id };
  const state = useLoad(assignment.id, async () => ({
    detail: await call(api.GET("/api/v1/classrooms/{id}/assignments/{assignmentId}", { params: { path } })),
    at: new Date(),
  }));
  const [grading, setGrading] = useState<Row>();
  const { reload: refresh } = state;
  useEffect(() => {
    const look = () => document.visibilityState === "visible" && refresh();
    const timer = setInterval(look, pollEvery);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [refresh, assignment.status]);
  const changed = () => {
    refresh();
    reload();
  };
  const { act, send, busy } = useRequest(changed);
  if (!state.data) return state.error ? <Problem error={state.error} retry={refresh} /> : <Skeleton label={t("portal.loadingAssignmentDetails")} />;
  const { detail, at } = state.data;
  const { counts, column } = detail;
  const graded = detail.mode === "NILAI";

  const approve = (submissionIds: string[]) =>
    act(() =>
      send(call(api.POST("/api/v1/classrooms/{id}/assignments/{assignmentId}/approval", { params: { path }, body: { submissionIds } })), ({ approved, conflicts }) =>
        conflicts > 0
          ? t("portal.approvedWithConflicts", { count: approved, conflicts })
          : approved > 0
            ? t("portal.gradesApprovedAndAddedToTheGradebook", { count: approved })
            : t("portal.noNewGradesAreReadyForApproval"),
      ),
    );
  const resolve = ({ id, version }: Submission, use: "ASSIGNMENT" | "GRADEBOOK") =>
    act(() =>
      send(
        call(
          api.PUT("/api/v1/classrooms/{id}/assignments/{assignmentId}/submissions/{submissionId}/resolution", {
            params: { path: { ...path, submissionId: id } },
            body: { version, use },
          }),
        ),
        t(use === "ASSIGNMENT" ? "portal.assignmentGradeAppliedToTheGradebook" : "portal.existingGradebookGradeKept"),
      ),
    );

  const figures = [
    ["portal.activeStudents", detail.rows.length],
    ["portal.submitted", counts.submitted],
    ...(detail.source === "EXAM" ? [["portal.needsReview", counts.needsReview] as const] : []),
    ...(graded ? ([["portal.readyForApproval", counts.ready] as const, ["portal.approved", counts.approved] as const] as const) : []),
  ] as const;
  return (
    <>
      <div className="portal-detail-head">
        <div>
          <h3>{detail.title}</h3>
          <div className="portal-badges">
            <AssignmentPills assignment={detail} />
            {graded &&
              (column ? (
                <span className="pill is-enrichment">{t("portal.columnPill", { title: column.title, max: column.maxScore })}</span>
              ) : (
                <span className="pill is-remedial">{t("portal.gradebookColumnDeleted")}</span>
              ))}
            <span className="live-pill" title={t("portal.liveHelp")}>
              <i aria-hidden />
              {t("portal.live")} · {at.toLocaleTimeString(lang === "en" ? "en" : "id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
          </div>
        </div>
        <div className="button-row">
          {detail.status === "PUBLISHED" && (
            <button type="button" className="btn" onClick={onQr}>
              <QrCodeIcon size={16} aria-hidden />
              {t("portal.assignmentQrCode")}
            </button>
          )}
          <button type="button" className="btn" disabled={busy} onClick={refresh}>
            <RefreshCwIcon size={16} aria-hidden />
            {t("portal.refresh")}
          </button>
          {graded && (
            <button type="button" className="btn btn-primary" disabled={busy || counts.ready === 0} onClick={() => approve([])}>
              <CircleCheckIcon size={17} aria-hidden />
              {t("portal.approveAll", { count: counts.ready })}
            </button>
          )}
        </div>
      </div>
      {detail.instructions && (
        <p className="quiet portal-instructions">
          <strong>{t("portal.instructions")}</strong> {detail.instructions}
        </p>
      )}
      <div className="stats portal-stats">
        {figures.map(([label, value]) => (
          <div key={label} className="stat">
            <span>{t(label)}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <Rows detail={detail} busy={busy} onGrade={setGrading} onApprove={(id) => approve([id])} onResolve={resolve} />
      {detail.analysis && <AnalysisList analysis={detail.analysis} />}
      {grading?.submission && (
        <Grading
          path={{ ...path, submissionId: grading.submission.id }}
          questions={detail.questions}
          row={grading}
          submission={grading.submission}
          onClose={() => setGrading(undefined)}
          onSaved={changed}
        />
      )}
    </>
  );
}

const looks: Partial<Record<Submission["status"], string>> = {
  APPROVED: "is-pass",
  COMPLETED: "is-pass",
  AUTO_GRADED: "is-enrichment",
  REVIEWED: "is-enrichment",
  NEEDS_REVIEW: "is-provisional",
  REGRADE_PENDING: "is-provisional",
};
const approvable = new Set<Submission["status"]>(["AUTO_GRADED", "REVIEWED", "REGRADE_PENDING"]);

type RowsProps = {
  detail: Detail;
  busy: boolean;
  onGrade: (row: Row) => void;
  onApprove: (submissionId: string) => void;
  onResolve: (submission: Submission, use: "ASSIGNMENT" | "GRADEBOOK") => void;
};

function Rows({ detail, busy, onGrade, onApprove, onResolve }: RowsProps) {
  const { t } = useI18n();
  const exam = detail.source === "EXAM";
  const graded = detail.mode === "NILAI";
  const actions = (row: Row, submission: Submission) => (
    <div className="portal-badges">
      <button type="button" className="btn btn-mini" disabled={busy} onClick={() => onGrade(row)}>
        <PencilLineIcon size={13} aria-hidden />
        {t(submission.status === "NEEDS_REVIEW" ? "portal.grade" : "portal.viewEdit")}
      </button>
      {graded && approvable.has(submission.status) && (
        <button type="button" className="btn btn-primary btn-mini" disabled={busy} onClick={() => onApprove(submission.id)}>
          <CircleCheckIcon size={13} aria-hidden />
          {t("portal.approveAddToGradebook")}
        </button>
      )}
    </div>
  );
  return (
    <div className="table-frame">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">{t("portal.number")}</th>
            <th scope="col">{t("portal.studentName")}</th>
            <th scope="col">{t("portal.status")}</th>
            {exam && <th scope="col">{t("portal.assignmentScore")}</th>}
            {graded && <th scope="col">{t("portal.gradebook")}</th>}
            {exam && <th scope="col">{t("portal.actions")}</th>}
          </tr>
        </thead>
        <tbody>
          {detail.rows.map((row) => {
            const { submission } = row;
            return (
              <tr key={row.studentId}>
                <td className="num">{row.rollNumber}</td>
                <td>
                  <strong>{row.name}</strong> {submission?.late && <span className="pill is-provisional">{t("portal.late")}</span>}
                </td>
                <td>
                  {submission ? (
                    <div className="portal-badges">
                      <span className={`pill ${looks[submission.status]}`}>{t(`submission.${submission.status}`)}</span>
                      {submission.sync !== "NONE" && (
                        <span className={`pill ${submission.sync === "CONFLICT" || submission.sync === "LINK_MISSING" ? "is-remedial" : "is-enrichment"}`}>
                          {t(`sync.${submission.sync}`)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="pill is-empty">{t("portal.notStarted")}</span>
                  )}
                </td>
                {exam && <td className="num">{submission ? `${submission.score} / ${submission.maxScore}` : "—"}</td>}
                {graded && (
                  <td>
                    {submission?.sync === "CONFLICT" ? (
                      <Conflict submission={submission} busy={busy} onResolve={onResolve} />
                    ) : (
                      <strong className="num">{submission?.finalScore ?? "—"}</strong>
                    )}
                  </td>
                )}
                {exam && <td>{submission ? actions(row, submission) : <span className="quiet">—</span>}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Conflict({ submission, busy, onResolve }: { submission: Submission } & Pick<RowsProps, "busy" | "onResolve">) {
  const { t } = useI18n();
  return (
    <div className="portal-conflict">
      <span>
        <TriangleAlertIcon size={13} aria-hidden /> {t("portal.assignment")} <strong>{submission.finalScore}</strong> {t("portal.bookScore")}{" "}
        <strong>{submission.conflictScore ?? t("portal.excused")}</strong>
      </span>
      <div className="portal-badges">
        <button type="button" className="btn btn-primary btn-mini" disabled={busy} onClick={() => onResolve(submission, "ASSIGNMENT")}>
          {t("portal.useAssignmentGrade")}
        </button>
        <button type="button" className="btn btn-mini" disabled={busy} onClick={() => onResolve(submission, "GRADEBOOK")}>
          {t("portal.keepGradebookGrade")}
        </button>
      </div>
    </div>
  );
}
