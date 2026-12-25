"use client";

import type { ApiError } from "@imajilearn/api-client";
import { dayText, useErrorText, useI18n } from "@imajilearn/ui";
import { ArrowRightIcon, BookOpenTextIcon, CalendarDaysIcon, ChevronRightIcon, FilesIcon, FileTextIcon, FolderIcon } from "lucide-react";
import Link from "next/link";
import { Mascot } from "../mascot";
import { Skeleton } from "../skeleton";
import { isWorking, type Media } from "./kinds";
import { pageText } from "./pages";

type Props = {
  label: string;
  empty: string;
  items?: Media[];
  error?: ApiError;
  onRetry: () => void;
  hrefOf: (media: Media) => string;
  /** Unfinished media continue in a dialog on the same page. */
  onResume: (media: Media) => void;
};

export function MediaList({ label, empty, items, error, onRetry, hrefOf, onResume }: Props) {
  const { t } = useI18n();
  const errorText = useErrorText();
  return (
    <section className="material-media-history" aria-label={label}>
      {error && (
        <div className="material-history-error">
          <p role="alert">{errorText(error)}</p>
          <button type="button" className="btn" onClick={onRetry}>
            {t("retry")}
          </button>
        </div>
      )}
      {!items && !error && <Skeleton label={t("studio.loadingHistory")} />}
      {items?.length === 0 && (
        <div className="empty-library" role="status">
          <div aria-hidden>
            <Mascot kind="correction" mood="calm" />
          </div>
          <h3>{empty}</h3>
        </div>
      )}
      {items && items.length > 0 && (
        <ul className="material-history-list material-history-cards">
          {items.map((media) => (
            <li key={media.id}>
              {media.status === "ready" ? (
                <Link href={hrefOf(media)} scroll={false}>
                  <Card media={media} />
                </Link>
              ) : (
                <button type="button" onClick={() => onResume(media)}>
                  <Card media={media} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Card({ media }: { media: Media }) {
  const { t, lang } = useI18n();
  const { source, status } = media;
  return (
    <>
      <span className="material-file-icon" aria-hidden>
        {source.pdf ? <FileTextIcon size={30} /> : <BookOpenTextIcon size={30} />}
      </span>
      <span className="material-history-copy">
        <strong>{media.title}</strong>
        <span className="material-history-origin">
          <span className="material-history-folder">
            <FolderIcon size={16} aria-hidden />
            {source.subject || t("studio.noSubject")}
          </span>
          <ChevronRightIcon size={14} aria-hidden />
          <span>{source.file || source.title}</span>
        </span>
        <span className="material-history-meta">
          <span>
            <FilesIcon size={15} aria-hidden />
            {media.pages.length ? `${t("studio.pagePrefix")}${pageText(media.pages)}` : t("studio.wholeMaterial")}
          </span>
          {media.generatedAt && (
            <time dateTime={media.generatedAt}>
              <CalendarDaysIcon size={15} aria-hidden />
              {dayText(media.generatedAt.slice(0, 10), lang)}
            </time>
          )}
          {status !== "ready" && (
            <span className="material-history-status">{t(status === "draft" ? "studio.notCreated" : isWorking(media) ? "studio.gettingReady" : "studio.incomplete")}</span>
          )}
        </span>
      </span>
      <span className="material-history-action">
        {t(status === "ready" ? "studio.open" : "studio.continue")}
        <ArrowRightIcon size={18} aria-hidden />
      </span>
    </>
  );
}
