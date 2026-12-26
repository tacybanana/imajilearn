"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n, type useLoad } from "@imajilearn/ui";
import { BookOpenTextIcon, FileTextIcon, FolderIcon, SearchIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Problem } from "../classwork/shell";
import { Mascot } from "../mascot";
import { Skeleton } from "../skeleton";

type Material = Schemas["Material"];
type Props = { state: ReturnType<typeof useLoad<Material[]>>; subjects: Schemas["Subject"][]; onPick: (id: string) => void; children?: ReactNode };

/** The active materials of a teacher, to pick one from. */
export function SourceList({ state, subjects, onPick, children }: Props) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string>();
  const items = state.data?.filter((item) => !item.archived);
  const matches = items?.filter((item) => item.title.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <div className="studio-source-tools">
        <label className="studio-source-search">
          <SearchIcon size={20} aria-hidden />
          <input aria-label={t("studio.searchMaterials")} placeholder={t("studio.searchMaterials")} value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        {children}
      </div>
      {!matches ? (
        state.error ? (
          <Problem error={state.error} retry={state.reload} />
        ) : (
          <Skeleton label={t("studio.loadingMaterials")} />
        )
      ) : matches.length === 0 ? (
        items!.length > 0 && (
          <div className="studio-source-empty">
            <Mascot kind="book" />
            <p>{t("studio.materialsNotFound")}</p>
          </div>
        )
      ) : (
        <ul className="studio-source-list">
          {matches.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-label={item.title}
                aria-describedby={`source-${item.id}`}
                aria-busy={picked === item.id}
                onClick={() => {
                  setPicked(item.id);
                  onPick(item.id);
                }}
              >
                <span className="studio-source-file-icon" aria-hidden>
                  {item.pages > 0 ? <FileTextIcon size={26} /> : <BookOpenTextIcon size={26} />}
                </span>
                <span className="studio-source-copy">
                  <strong>{item.title}</strong>
                  <span id={`source-${item.id}`} className="studio-source-location">
                    <FolderIcon size={14} aria-hidden />
                    {subjects.find((subject) => subject.id === item.subjectId)?.name ?? t("studio.noSubject")}
                    <span aria-hidden>·</span>
                    {item.file?.name ?? t("studio.materialText")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
