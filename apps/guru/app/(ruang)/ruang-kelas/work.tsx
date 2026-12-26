"use client";

import { Confirm, momentText, useI18n } from "@imajilearn/ui";
import { PlusIcon, QrCodeIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { Mascot } from "../../mascot";
import { AskDelete, useNotify } from "../../notify";
import { Progress } from "./progress";
import { api, call, CopyLink, QrDialog, roomUrl, useRequest, type Schemas } from "./shared";

type Assignment = Schemas["Assignment"];

const statuses = {
  PUBLISHED: { label: "portal.active", look: "is-pass" },
  CLOSED: { label: "portal.closed", look: "is-left" },
  ARCHIVED: { label: "portal.archived", look: "is-left" },
};
const sources = { EXAM: "portal.questionsExams", LKPD: "portal.sourceLkpd", MATERIAL: "portal.learningMaterials" };

export function AssignmentPills({ assignment: { status, source, mode } }: { assignment: Assignment }) {
  const { t } = useI18n();
  return (
    <>
      <span className={`pill ${statuses[status].look}`}>{t(statuses[status].label)}</span>
      <span className="pill is-empty">
        {t(sources[source])} · {t(`mode.${mode}`)}
      </span>
    </>
  );
}

type Props = {
  classroom: Schemas["Classroom"];
  code: string;
  assignments: Assignment[];
  selected?: string;
  onSelect: (id?: string) => void;
  onShare: () => void;
  reload: () => void;
};

export function Work({ classroom, code, assignments, selected, onSelect, onShare, reload }: Props) {
  const { t } = useI18n();
  const [showing, setShowing] = useState<Assignment>();
  const [removing, setRemoving] = useState<Assignment>();
  const open = assignments.find(({ id }) => id === selected) ?? assignments[0];
  const item = (assignment: Assignment) => (
    <AssignmentItem
      key={assignment.id}
      classroomId={classroom.id}
      code={code}
      assignment={assignment}
      selected={assignment.id === open?.id}
      onSelect={() => onSelect(assignment.id)}
      onQr={() => setShowing(assignment)}
      onRemove={() => setRemoving(assignment)}
      reload={reload}
    />
  );
  return (
    <section className="portal-work no-print" aria-label={t("portal.assignmentsAndGrading")}>
      <div className="card">
        <div className="portal-head">
          <h2>{t("portal.assignmentCount", { count: assignments.length })}</h2>
        </div>
        {assignments.length === 0 ? (
          <div className="empty">
            <p>{t("portal.nothingSharedYet")}</p>
            <button type="button" className="btn" onClick={onShare}>
              <PlusIcon size={16} aria-hidden />
              {t("portal.shareTheFirstAssignment")}
            </button>
          </div>
        ) : (
          <div className="portal-list">{assignments.map(item)}</div>
        )}
      </div>
      <div className="card">
        {open ? (
          <Progress key={open.id} classroomId={classroom.id} assignment={open} onQr={() => setShowing(open)} reload={reload} />
        ) : (
          <div className="empty">
            <p>{t("portal.selectAnAssignment")}</p>
          </div>
        )}
      </div>
      {showing && <QrDialog title={showing.title} className={classroom.name} code={code} taskId={showing.id} onClose={() => setShowing(undefined)} />}
      {removing && <Remove classroomId={classroom.id} assignment={removing} onClose={() => setRemoving(undefined)} reload={reload} />}
    </section>
  );
}

type ItemProps = {
  classroomId: string;
  code: string;
  assignment: Assignment;
  selected: boolean;
  onSelect: () => void;
  onQr: () => void;
  onRemove: () => void;
  reload: () => void;
};

const setStatus = (id: string, assignmentId: string, status: Assignment["status"]) =>
  call(api.PUT("/api/v1/classrooms/{id}/assignments/{assignmentId}/status", { params: { path: { id, assignmentId } }, body: { status } }));

function AssignmentItem({ classroomId, code, assignment, selected, onSelect, onQr, onRemove, reload }: ItemProps) {
  const { t, lang } = useI18n();
  const { act, send, busy } = useRequest(reload);
  const { id, title, status, dueAt, submissions } = assignment;
  const live = status === "PUBLISHED";
  const toggle = () => act(() => send(setStatus(classroomId, id, live ? "CLOSED" : "PUBLISHED"), t(live ? "portal.assignmentClosed" : "portal.assignmentReopened")));
  return (
    <article className={selected ? "portal-item is-selected" : "portal-item"}>
      <button type="button" className="portal-item-open" aria-current={selected ? "true" : undefined} onClick={onSelect}>
        <span className="portal-badges">
          <AssignmentPills assignment={assignment} />
        </span>
        <strong>{title}</strong>
        <span className="quiet">
          {t("portal.submissionCount", { count: submissions })}
          {dueAt && t("portal.due", { date: momentText(dueAt, lang) })}
        </span>
      </button>
      <div className="portal-badges">
        <CopyLink url={roomUrl(code, id)} size={13} />
        {live && (
          <button type="button" className="btn btn-mini" onClick={onQr}>
            <QrCodeIcon size={13} aria-hidden />
            {t("portal.assignmentQrCode")}
          </button>
        )}
        {status !== "ARCHIVED" && (
          <button type="button" className="btn btn-mini" disabled={busy} onClick={toggle}>
            {t(live ? "portal.close" : "portal.open")}
          </button>
        )}
        <button type="button" className="btn btn-danger btn-mini" disabled={busy} aria-label={t("portal.deleteNamed", { title })} onClick={onRemove}>
          <Trash2Icon size={13} aria-hidden />
        </button>
      </div>
    </article>
  );
}

/** Answers of students are never deleted this way, so an assignment that has some goes to the archive instead. */
function Remove({ classroomId, assignment, onClose, reload }: { classroomId: string; assignment: Assignment; onClose: () => void; reload: () => void }) {
  const { t } = useI18n();
  const notify = useNotify();
  const { id, title } = assignment;
  if (assignment.submissions > 0) {
    return (
      <Confirm
        title={t("portal.archiveAssignment")}
        body={t("portal.archiveInstead", { title })}
        action={t("portal.archive")}
        art={<Mascot kind="eraser" mood="think" />}
        onConfirm={() =>
          setStatus(classroomId, id, "ARCHIVED").then(() => {
            notify(t("portal.assignmentArchived"));
            reload();
          })
        }
        onClose={onClose}
      />
    );
  }
  return (
    <AskDelete
      title={t("portal.deleteAssignment")}
      body={t("portal.deleteFromClassroom", { title })}
      action={t("portal.delete")}
      onConfirm={() =>
        call(api.DELETE("/api/v1/classrooms/{id}/assignments/{assignmentId}", { params: { path: { id: classroomId, assignmentId: id } } })).then(() => {
          notify(t("portal.assignmentDeleted"), "delete");
          reload();
        })
      }
      onClose={onClose}
    />
  );
}
