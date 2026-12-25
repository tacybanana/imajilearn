"use client";

import { asApiError, Dialog, Dismiss, useAction, useErrorText, useI18n } from "@imajilearn/ui";
import { QrCode } from "@imajilearn/ui/official";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";
import { showCode } from "../../classwork/room-code";
import { useNotify } from "../../notify";

export { api, call, type Schemas } from "@imajilearn/api-client";
export { asApiError };

/** Runs a request, tells how it went and loads the page again. */
export function useRequest(reload: () => void) {
  const { run, busy } = useAction();
  const notify = useNotify();
  const errorText = useErrorText();
  const send = <T,>(request: Promise<T>, message: string | ((result: T) => string)) =>
    request.then(
      (result) => {
        notify(typeof message === "string" ? message : message(result));
        reload();
        return true;
      },
      (error) => {
        notify(errorText(asApiError(error)), "error");
        return false;
      },
    );
  return { busy, act: (action: () => Promise<unknown>) => void run(action), send };
}

/** The address a student opens, with the app it was made in. */
export const roomPath = (code: string, taskId?: string) => `/ruang/${code}${taskId ? `/tugas/${taskId}` : ""}`;
export const roomUrl = (code: string, taskId?: string) => window.location.origin + roomPath(code, taskId);

export function CopyLink({ url, className = "btn btn-mini", size = 14, label = "portal.copyLink" }: { url: string; className?: string; size?: number; label?: string }) {
  const { t } = useI18n();
  const notify = useNotify();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify(t("portal.copyBlocked"), "error");
    }
  };
  const Icon = copied ? CheckIcon : CopyIcon;
  return (
    <button type="button" className={className} onClick={copy}>
      <Icon size={size} aria-hidden />
      {t(copied ? "portal.copied" : label)}
    </button>
  );
}

type QrProps = { title: string; className?: string; code: string; taskId?: string; onClose: () => void };

/** Large enough to scan from the back of the room. */
export function QrDialog({ title, className, code, taskId, onClose }: QrProps) {
  const { t } = useI18n();
  const url = roomUrl(code, taskId);
  return (
    <Dialog
      title={title}
      className="portal-qr"
      onClose={onClose}
      intro={
        <>
          {className && <p className="portal-qr-class">{className}</p>}
          <p>{t(taskId ? "portal.scanForTask" : "portal.scanForRoom")}</p>
        </>
      }
    >
      <div className="portal-qr-body">
        <div className="portal-qr-code">
          <span>{t("portal.classCodeLabel")}</span>
          <strong>{showCode(code)}</strong>
        </div>
        <div className="portal-qr-frame">
          <QrCode value={url} label={t("portal.qrCodeFor", { title })} />
        </div>
        <code>{url}</code>
        <div className="button-row">
          <CopyLink url={url} className="btn" size={17} label="portal.copyQrLink" />
          <Dismiss className="btn btn-primary">{t("portal.close")}</Dismiss>
        </div>
      </div>
    </Dialog>
  );
}
