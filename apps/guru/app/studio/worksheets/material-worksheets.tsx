"use client";

import type { Schemas } from "@imajilearn/api-client";
import { momentDay, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { ArrowRightIcon, CalendarDaysIcon, FileSpreadsheetIcon, PlusIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Mascot } from "../../mascot";
import { Skeleton } from "../../skeleton";
import { WorksheetFacts } from "./worksheet-library";
import { loadWorksheets } from "./worksheet-studio";
import "./worksheets.css";

/** The worksheets that were made from one material. */
export function MaterialWorksheets({ material }: { material: Schemas["MaterialDetail"] }) {
  const { t, lang } = useI18n();
  const errorText = useErrorText();
  const { data, error, reload } = useLoad("worksheets", loadWorksheets);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = data?.items.filter(
    ({ title, subject, sources }) => sources.some(({ materialId }) => materialId === material.id) && `${title} ${subject}`.toLowerCase().includes(needle),
  );
  return (
    <div className="material-panel material-output-page">
      <section className="lkpd-material-tab" aria-label={t("studio.materialWorksheets")}>
        <div className="lkpd-material-tab-header">
          <h2>{t("studio.lkpd")}</h2>
          {!material.archived && (
            <Link className="btn btn-primary" href={`/lkpd?materi=${material.id}`}>
              <PlusIcon size={18} aria-hidden />
              {t("studio.newWorksheet")}
            </Link>
          )}
        </div>
        <label className="material-history-search">
          <SearchIcon size={20} aria-hidden />
          <input
            type="search"
            aria-label={t("studio.searchMaterialWorksheets")}
            placeholder={t("studio.searchWorksheetTitleOrSubject")}
            value={query}
            maxLength={200}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {error ? (
          <div className="material-history-error">
            <p role="alert">{errorText(error)}</p>
            <button type="button" className="btn" onClick={reload}>
              {t("studio.retry")}
            </button>
          </div>
        ) : !shown ? (
          <Skeleton label={t("studio.loadingMaterialWorksheets")} />
        ) : shown.length === 0 ? (
          <div className="empty-library" role="status">
            <div aria-hidden>
              <Mascot kind="pen" mood="calm" />
            </div>
            <div>
              <h3>{t(needle ? "studio.noMatchingWorksheets" : "studio.noMaterialWorksheets")}</h3>
              {!needle && !material.archived && <p>{t("studio.worksheetTypesHelp")}</p>}
            </div>
          </div>
        ) : (
          <ul className="material-history-list material-history-cards">
            {shown.map((worksheet) => (
              <li key={worksheet.id}>
                <Link href={`/lkpd?hasil=${worksheet.id}`}>
                  <span className="material-file-icon" aria-hidden>
                    <FileSpreadsheetIcon size={28} />
                  </span>
                  <span className="material-history-copy">
                    <strong>{worksheet.title}</strong>
                    <span className="material-history-meta">
                      <WorksheetFacts worksheet={worksheet} />
                      <time dateTime={worksheet.updatedAt}>
                        <CalendarDaysIcon size={15} aria-hidden />
                        {momentDay(worksheet.updatedAt, lang)}
                      </time>
                    </span>
                  </span>
                  <span className="material-history-action">
                    {t("studio.open")}
                    <ArrowRightIcon size={18} aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
