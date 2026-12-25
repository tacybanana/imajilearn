"use client";

import { ApiError } from "@imajilearn/api-client";
import { Dialog, useErrorText, useI18n } from "@imajilearn/ui";
import { ArrowRightIcon, CircleAlertIcon, CircleCheckIcon, LoaderCircleIcon, Maximize2Icon, Minimize2Icon, XIcon } from "lucide-react";
import Link from "next/link";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { Mascot } from "../mascot";
import { isWorking, progressText, studioOf, type Media } from "./kinds";
import { loadMedia } from "./load";
import "./media-jobs.css";

const FollowContext = createContext<(media: Media) => void>(() => {});
/** Hands a running generation to the corner of the screen, where it stays while someone moves through the app. */
export const useFollow = () => use(FollowContext);

export const resultHref = ({ kind, id }: Media) => `${studioOf(kind).route}?hasil=${id}`;
export const draftHref = ({ kind, id }: Media) => `${studioOf(kind).route}?draf=${id}`;

export function MediaJobs({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<Media[]>([]);
  const follow = useCallback((media: Media) => setJobs((list) => [...list.filter((job) => job.id !== media.id), media]), []);
  const drop = (id: string) => setJobs((list) => list.filter((job) => job.id !== id));
  const working = jobs
    .filter(isWorking)
    .map((job) => job.id)
    .join();
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => {
      for (const id of working.split(",")) {
        loadMedia(id).then(
          (next) => setJobs((list) => list.map((job) => (job.id === id ? next : job))),
          (error: unknown) => {
            // Signed out, or the material is gone. Anything else may pass.
            if (error instanceof ApiError && [401, 403, 404].includes(error.status)) drop(id);
          },
        );
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [working]);
  return (
    <FollowContext value={follow}>
      {children}
      {jobs.length > 0 && <JobList jobs={jobs} onDrop={drop} />}
    </FollowContext>
  );
}

function JobList({ jobs, onDrop }: { jobs: Media[]; onDrop: (id: string) => void }) {
  const { t } = useI18n();
  const [openId, setOpenId] = useState<string>();
  const open = jobs.find((job) => job.id === openId);
  return (
    <>
      <aside className="media-jobs" aria-label={t("studio.mediaGenerationJobs")}>
        {jobs.map((job) => (
          <Job key={job.id} job={job} onOpen={() => setOpenId(job.id)} onDrop={() => onDrop(job.id)} />
        ))}
      </aside>
      {open && (
        <Dialog title={isWorking(open) ? progressText(t, open) : t(studioOf(open.kind).label)} onClose={() => setOpenId(undefined)}>
          <p className="media-job-source">{open.title}</p>
          {isWorking(open) ? <Progress /> : <Outcome job={open} onDone={() => onDrop(open.id)} />}
        </Dialog>
      )}
    </>
  );
}

function Outcome({ job, onDone }: { job: Media; onDone: () => void }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const ready = job.status === "ready";
  return (
    <>
      <p role={ready ? "status" : "alert"}>{ready ? t("studio.mediaResultSaved") : errorText(new ApiError(0, job.problem.code, job.problem.message))}</p>
      <Link className="btn btn-primary" href={ready ? resultHref(job) : draftHref(job)} onClick={onDone}>
        <ArrowRightIcon size={18} aria-hidden />
        {t(ready ? "studio.openResult" : "studio.openDraft")}
      </Link>
    </>
  );
}

function Job({ job, onOpen, onDrop }: { job: Media; onOpen: () => void; onDrop: () => void }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const ready = job.status === "ready";
  const failed = job.status === "failed";
  const Icon = ready ? CircleCheckIcon : failed ? CircleAlertIcon : LoaderCircleIcon;
  const name = t(studioOf(job.kind).label);
  return (
    <div className={`media-job is-${ready ? "ready" : failed ? "failed" : "running"}`}>
      <Icon className="media-job-icon" size={22} aria-hidden />
      <div className="media-job-copy">
        <strong role={failed ? "alert" : "status"}>{ready ? t("studio.mediaReady", { name }) : failed ? t("studio.mediaNamedIncomplete", { name }) : progressText(t, job)}</strong>
        <span title={job.title}>{job.title}</span>
        {failed && <p>{errorText(new ApiError(0, job.problem.code, job.problem.message))}</p>}
        {ready || failed ? (
          <Link className="media-job-link" href={ready ? resultHref(job) : draftHref(job)} onClick={onDrop}>
            {t(ready ? "studio.openResult" : "studio.openDraft")}
            <ArrowRightIcon size={16} aria-hidden />
          </Link>
        ) : (
          <button type="button" className="media-job-link" onClick={onOpen}>
            <Maximize2Icon size={15} aria-hidden />
            {t("studio.viewProgress")}
          </button>
        )}
      </div>
      {(ready || failed) && (
        <button type="button" className="media-job-dismiss" aria-label={t("studio.dismissNamedNotice", { name: job.title })} onClick={onDrop}>
          <XIcon size={18} aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Shown while something is being made. Minimizing only closes the dialog around it, because the server does the work. */
export function Progress({ compact }: { compact?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="media-generation">
      <div className="media-generation-animation" role="status" aria-label={t("studio.generatingMediaA11y")}>
        {!compact && <Mascot kind="book" />}
        <div className="media-generation-bar" aria-hidden />
      </div>
      <p>{t("studio.mediaGenerationWait")}</p>
      <button type="button" className="btn" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
        <Minimize2Icon size={18} aria-hidden />
        {t("studio.minimize")}
      </button>
    </div>
  );
}
