"use client";

import { useI18n } from "@imajilearn/ui";
import { FileSpreadsheetIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { DocumentLibrary } from "../documents/library";
import { isGenerating, type DocumentInfo } from "../documents/use-document";
import { isTemplate, types } from "./worksheet";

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

export function WorksheetLibrary(props: Pick<ComponentProps<typeof DocumentLibrary>, "documents" | "limit" | "onNew" | "onOpen" | "onCopy" | "onDelete">) {
  const { t } = useI18n();
  return (
    <DocumentLibrary
      {...props}
      Icon={FileSpreadsheetIcon}
      unit={t("studio.lkpd")}
      facts={(worksheet) => <WorksheetFacts worksheet={worksheet} />}
      filter={{ label: "studio.filterWorksheetType", all: "studio.allTypes", options: types.map((type) => [type, t(`studio.worksheetTypes.${type}`)]), of: typeOf }}
      texts={{
        title: "studio.worksheetCollection",
        create: "studio.newWorksheet",
        search: "studio.searchWorksheets",
        sort: "studio.sortWorksheets",
        first: "studio.firstWorksheet",
        none: "studio.noWorksheetsYet",
        noneHelp: "studio.worksheetTypesHelp",
        noMatch: "studio.noMatchingWorksheets",
        noMatchHelp: "studio.noSavedWorksheets",
      }}
    />
  );
}
