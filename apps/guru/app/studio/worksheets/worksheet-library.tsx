"use client";

import { momentDay, useI18n } from "@imajilearn/ui";
import { ArrowRightIcon, CopyIcon, FileSpreadsheetIcon, PencilLineIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { Mascot } from "../../mascot";
import { isGenerating, type DocumentInfo } from "../documents/use-document";
import { isTemplate, types } from "./worksheet";

const orders: Record<string, (a: DocumentInfo, b: DocumentInfo) => number> = {
  newest: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  oldest: (a, b) => a.updatedAt.localeCompare(b.updatedAt),
  name: (a, b) => a.title.localeCompare(b.title, "id"),
};

const typeOf = ({ variety }: DocumentInfo) => (isTemplate(variety) ? "foldable" : variety);

export function StatusBadge({ worksheet }: { worksheet: DocumentInfo }) {
  const { t } = useI18n();
  const status = isGenerating(worksheet) ? "generating" : worksheet.status;
  return <span className={`lkpd-status-badge is-${status}`}>{t(`studio.worksheetStatuses.${status}`)}</span>;
}

/** Type, class, subject, number of items and status in one line. */
export function WorksheetFacts({ worksheet }: { worksheet: DocumentInfo }) {
  const { t } = useI18n();
  const { variety, grade, subject, items } = worksheet;
  const type = typeOf(worksheet);
  return (
    <>
      <span>
        {t(`studio.worksheetTypes.${type}`)}
        {isTemplate(variety) && ` · ${t(`studio.foldables.${variety}`)}`}
      </span>
      <span>
        {t("studio.grade")} {grade}
      </span>
      {subject && <span>{subject}</span>}
      <span>{t(`studio.worksheetCounts.${type}`, { count: items })}</span>
      <StatusBadge worksheet={worksheet} />
    </>
  );
}

type Props = {
  worksheets: DocumentInfo[];
  limit: number;
  onNew: () => void;
  onOpen: (id: string) => void;
  onCopy: (worksheet: DocumentInfo) => void;
  onDelete: (worksheet: DocumentInfo) => void;
};

export function WorksheetLibrary({ worksheets, limit, onNew, onOpen, onCopy, onDelete }: Props) {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ type: "", grade: "", subject: "" });
  const [order, setOrder] = useState("newest");
  const full = worksheets.length >= limit;
  const shown = worksheets
    .filter(
      (worksheet) =>
        (!filters.type || typeOf(worksheet) === filters.type) &&
        (!filters.grade || String(worksheet.grade) === filters.grade) &&
        (!filters.subject || worksheet.subject === filters.subject) &&
        `${worksheet.title} ${worksheet.subject}`.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(orders[order]);
  const subjects = [...new Set(worksheets.map(({ subject }) => subject).filter(Boolean))].sort();
  const filter = (name: keyof typeof filters, label: string, all: string, options: [string, string][]) => (
    <select className="input" aria-label={t(label)} value={filters[name]} onChange={(event) => setFilters({ ...filters, [name]: event.target.value })}>
      <option value="">{t(all)}</option>
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  );
  return (
    <section aria-labelledby="lkpd-library-title">
      <div className="lkpd-library-bar">
        <div className="lkpd-library-heading">
          <h2 id="lkpd-library-title">{t("studio.worksheetCollection")}</h2>
          <span className={`lkpd-quota-pill${full ? " is-full" : ""}`}>
            {worksheets.length} / {limit} {t("studio.lkpd")}
          </span>
        </div>
        <button type="button" className="btn btn-primary" disabled={full} onClick={onNew}>
          <PlusIcon size={18} aria-hidden />
          {t("studio.newWorksheet")}
        </button>
      </div>
      <div className="lkpd-library-filters">
        <label className="lkpd-search-field">
          <SearchIcon size={18} aria-hidden />
          <input
            type="search"
            aria-label={t("studio.searchWorksheets")}
            placeholder={t("studio.searchTitleOrSubject")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {filter(
          "type",
          "studio.filterWorksheetType",
          "studio.allTypes",
          types.map((type) => [type, t(`studio.worksheetTypes.${type}`)]),
        )}
        {filter(
          "grade",
          "studio.filterGrade",
          "studio.allGrades",
          [1, 2, 3, 4, 5, 6].map((grade) => [String(grade), `${t("studio.grade")} ${grade}`]),
        )}
        {filter(
          "subject",
          "studio.filterSubject",
          "studio.allSubjects",
          subjects.map((subject) => [subject, subject]),
        )}
        <select className="input" aria-label={t("studio.sortWorksheets")} value={order} onChange={(event) => setOrder(event.target.value)}>
          <option value="newest">{t("studio.newest")}</option>
          <option value="oldest">{t("studio.oldest")}</option>
          <option value="name">{t("studio.nameAZ")}</option>
        </select>
      </div>
      {shown.length ? (
        <div className="lkpd-saved-list">
          {shown.map((worksheet) => {
            const { id, title: name, updatedAt } = worksheet;
            return (
              <article key={id} className="lkpd-saved-item">
                <button type="button" className="lkpd-saved-open" onClick={() => onOpen(id)}>
                  <span className="lkpd-saved-icon" aria-hidden>
                    <FileSpreadsheetIcon size={24} />
                  </span>
                  <span className="lkpd-saved-copy">
                    <strong>{name}</strong>
                    <span className="lkpd-saved-meta">
                      <WorksheetFacts worksheet={worksheet} />
                      <time dateTime={updatedAt}>{momentDay(updatedAt, lang)}</time>
                    </span>
                  </span>
                  <ArrowRightIcon size={20} aria-hidden />
                </button>
                <div className="lkpd-saved-actions">
                  <button type="button" className="icon-btn" aria-label={t("studio.openAndEdit", { name })} title={t("studio.edit")} onClick={() => onOpen(id)}>
                    <PencilLineIcon size={19} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={t("studio.duplicateNamed", { name })}
                    title={t("studio.duplicate")}
                    disabled={full}
                    onClick={() => onCopy(worksheet)}
                  >
                    <CopyIcon size={19} aria-hidden />
                  </button>
                  <button type="button" className="icon-btn danger" aria-label={t("studio.deleteNamed", { name })} title={t("studio.delete")} onClick={() => onDelete(worksheet)}>
                    <Trash2Icon size={19} aria-hidden />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-library" role="status">
          <Mascot kind="pen" mood="calm" />
          <div>
            <h3>{t(worksheets.length ? "studio.noMatchingWorksheets" : "studio.noWorksheetsYet")}</h3>
            <p>{t(worksheets.length ? "studio.noSavedWorksheets" : "studio.worksheetTypesHelp")}</p>
            {!worksheets.length && (
              <button type="button" className="btn btn-primary" onClick={onNew}>
                <PlusIcon size={18} aria-hidden />
                {t("studio.firstWorksheet")}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
