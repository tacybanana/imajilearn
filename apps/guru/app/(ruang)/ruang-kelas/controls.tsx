"use client";

import { Confirm, useI18n } from "@imajilearn/ui";
import { QrCode } from "@imajilearn/ui/official";
import { DoorClosedIcon, DoorOpenIcon, ExternalLinkIcon, LogOutIcon, QrCodeIcon, RefreshCwIcon } from "lucide-react";
import { useState } from "react";
import { showCode } from "../../classwork/room-code";
import { Mascot } from "../../mascot";
import { AskDelete, useNotify } from "../../notify";
import { api, call, CopyLink, QrDialog, roomPath, roomUrl, useRequest, type Schemas } from "./shared";

type Props = { classroom: Schemas["Classroom"]; portal: Schemas["Portal"]; reload: () => void };

/** The code of the class with everything that opens, closes or changes the way in. */
export function Controls({ classroom, portal, reload }: Props) {
  const { t } = useI18n();
  const notify = useNotify();
  const { act, send, busy } = useRequest(reload);
  const [dialog, setDialog] = useState<"qr" | "code" | "signOut">();
  const { code, open } = portal;
  const path = { params: { path: { id: classroom.id } } };
  const close = () => setDialog(undefined);
  const done = (message: string) => () => {
    notify(t(message));
    reload();
  };
  const toggle = () =>
    act(() =>
      send(
        call(api.PUT("/api/v1/classrooms/{id}/portal", { ...path, body: { open: !open, notice: false } })),
        t(open ? "portal.classroomTemporarilyClosed" : "portal.classroomReopened"),
      ),
    );
  return (
    <section className="card portal-banner no-print" aria-label={t("portal.classroomControls")}>
      <div className="portal-code-block">
        <button
          type="button"
          className="portal-qr-thumb"
          aria-label={t("portal.showClassroomQrCodeOnTheProjector")}
          title={t("portal.showQrOnProjector")}
          onClick={() => setDialog("qr")}
        >
          <QrCode value={roomUrl(code)} label={t("portal.classroomQrCode", { code: showCode(code) })} />
        </button>
        <div className="portal-code" aria-label={t("portal.classCode", { code: showCode(code) })} role="img">
          {showCode(code)}
        </div>
        <div className="portal-code-meta">
          <div className="portal-badges">
            <span className={`pill ${open ? "is-pass" : "is-left"}`}>{t(open ? "portal.classroomOpen" : "portal.classroomClosed")}</span>
            <span className="pill is-empty">{t("portal.activeStudentCount", { count: portal.students.filter(({ active }) => active).length })}</span>
          </div>
          <div className="portal-badges">
            <code>{roomPath(code)}</code>
            <CopyLink url={roomUrl(code)} />
            <a className="btn btn-mini" href={roomPath(code)} target="_blank" rel="noopener noreferrer">
              <ExternalLinkIcon size={14} aria-hidden />
              {t("portal.open")}
            </a>
            <button type="button" className="btn btn-primary btn-mini" onClick={() => setDialog("qr")}>
              <QrCodeIcon size={14} aria-hidden />
              {t("portal.showQrOnProjector")}
            </button>
          </div>
        </div>
      </div>
      <div className="button-row portal-actions">
        <button type="button" className={open ? "btn" : "btn btn-primary"} disabled={busy} onClick={toggle}>
          {open ? <DoorClosedIcon size={17} aria-hidden /> : <DoorOpenIcon size={17} aria-hidden />}
          {t(open ? "portal.closeClassroom" : "portal.reopenClassroom")}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => setDialog("code")}>
          <RefreshCwIcon size={17} aria-hidden />
          {t("portal.changeCode")}
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => setDialog("signOut")}>
          <LogOutIcon size={17} aria-hidden />
          {t("portal.signOutAllDevices")}
        </button>
      </div>
      {dialog === "qr" && <QrDialog title={classroom.name} code={code} onClose={close} />}
      {dialog === "code" && (
        <Confirm
          title={t("portal.changeClassCode")}
          body={t("portal.changeCodeEffect")}
          action={t("portal.changeCode")}
          art={<Mascot kind="eraser" mood="think" />}
          onConfirm={() => call(api.POST("/api/v1/classrooms/{id}/portal/code", path)).then(done("portal.classroomCodeChanged"))}
          onClose={close}
        />
      )}
      {dialog === "signOut" && (
        <AskDelete
          title={t("portal.signOutAllStudentDevices")}
          body={t("portal.signOutEffect")}
          action={t("portal.signOutAll")}
          onConfirm={() => call(api.DELETE("/api/v1/classrooms/{id}/portal/sessions", path)).then(done("portal.allStudentDevicesSignedOut"))}
          onClose={close}
        />
      )}
    </section>
  );
}
