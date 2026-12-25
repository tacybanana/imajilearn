"use client";

import { asApiError, momentDay, useErrorText, useI18n } from "@imajilearn/ui";
import { ArrowRightIcon, CopyIcon, PencilLineIcon, PlusIcon, SearchIcon, Trash2Icon, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Mascot } from "../../mascot";
import { AskDelete, useNotify } from "../../notify";
import type { DocumentInfo } from "./use-document";

const orders: Record<string, (a: DocumentInfo, b: DocumentInfo) => number> = {
  newest: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  oldest: (a, b) => a.updatedAt.localeCompare(b.updatedAt),
  name: (a, b) => a.title.localeCompare(b.title, "id"),
};

type Filter = { label: string; all: string; options: [string, string][]; of: (document: DocumentInfo) => string };
type Props = {
  documents: DocumentInfo[];
  limit: number;
  Icon: LucideIcon;
  /** Follows the number of documents. */
  unit?: string;
  /** Names of texts, not the texts themselves. */
  texts: { title: string; create: string; search: string; sort?: string; first: string; none: string; noneHelp?: string; noMatch: string; noMatchHelp?: string };
  /** One more filter in front of the class and the subject. */
  filter?: Filter;
  facts: (document: DocumentInfo) => ReactNode;
  onNew: () => void;
  onOpen: (id: string) => void;
  onCopy: (document: DocumentInfo) => void;
  onDelete: (document: DocumentInfo) => void;
};

/** The saved documents of one kind, with search, filters and actions. */
export function DocumentLibrary({ documents, limit, Icon, unit, texts, filter, facts, onNew, onOpen, onCopy, onDelete }: Props) {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [order, setOrder] = useState("newest");
  const full = documents.length >= limit;
  const filters: Filter[] = [
    ...(filter ? [filter] : []),
    {
      label: "studio.filterGrade",
      all: "studio.allGrades",
      options: [1, 2, 3, 4, 5, 6].map((grade) => [String(grade), `${t("studio.grade")} ${grade}`]),
      of: ({ grade }) => String(grade),
    },
    {
      label: "studio.filterSubject",
      all: "studio.allSubjects",
      options: [...new Set(documents.map(({ subject }) => subject).filter(Boolean))].sort().map((subject) => [subject, subject]),
      of: ({ subject }) => subject,
    },
  ];
  const shown = documents
    .filter(
      (document) =>
        filters.every(({ label, of }) => !picked[label] || of(document) === picked[label]) &&
        `${document.title} ${document.subject}`.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(orders[order]);
  return (
    <section aria-labelledby="library-title">
      <div className="lkpd-library-bar">
        <div className="lkpd-library-heading">
          <h2 id="library-title">{t(texts.title)}</h2>
          <span className={`lkpd-quota-pill${full ? " is-full" : ""}`}>
            {documents.length} / {limit} {unit}
          </span>
        </div>
        <button type="button" className="btn btn-primary" disabled={full} onClick={onNew}>
          <PlusIcon size={18} aria-hidden />
          {t(texts.create)}
        </button>
      </div>
      <div className="lkpd-library-filters">
        <label className="lkpd-search-field">
          <SearchIcon size={18} aria-hidden />
          <input type="search" aria-label={t(texts.search)} placeholder={t("studio.searchTitleOrSubject")} value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        {filters.map(({ label, all, options }) => (
          <select key={label} className="input" aria-label={t(label)} value={picked[label] ?? ""} onChange={(event) => setPicked({ ...picked, [label]: event.target.value })}>
            <option value="">{t(all)}</option>
            {options.map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        ))}
        {texts.sort && (
          <select className="input" aria-label={t(texts.sort)} value={order} onChange={(event) => setOrder(event.target.value)}>
            <option value="newest">{t("studio.newest")}</option>
            <option value="oldest">{t("studio.oldest")}</option>
            <option value="name">{t("studio.nameAZ")}</option>
          </select>
        )}
      </div>
      {shown.length ? (
        <div className="lkpd-saved-list">
          {shown.map((document) => {
            const { id, title: name, updatedAt } = document;
            return (
              <article key={id} className="lkpd-saved-item">
                <button type="button" className="lkpd-saved-open" onClick={() => onOpen(id)}>
                  <span className="lkpd-saved-icon" aria-hidden>
                    <Icon size={24} />
                  </span>
                  <span className="lkpd-saved-copy">
                    <strong>{name}</strong>
                    <span className="lkpd-saved-meta">
                      {facts(document)}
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
                    onClick={() => onCopy(document)}
                  >
                    <CopyIcon size={19} aria-hidden />
                  </button>
                  <button type="button" className="icon-btn danger" aria-label={t("studio.deleteNamed", { name })} title={t("studio.delete")} onClick={() => onDelete(document)}>
                    <Trash2Icon size={19} aria-hidden />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty texts={texts} any={documents.length > 0} onNew={onNew} />
      )}
    </section>
  );
}

function Empty({ texts, any, onNew }: Pick<Props, "texts" | "onNew"> & { any: boolean }) {
  const { t } = useI18n();
  const help = any ? texts.noMatchHelp : texts.noneHelp;
  return (
    <div className="empty-library" role="status">
      <Mascot kind="pen" mood="calm" />
      <div>
        <h3>{t(any ? texts.noMatch : texts.none)}</h3>
        {help && <p>{t(help)}</p>}
        {!any && (
          <button type="button" className="btn btn-primary" onClick={onNew}>
            <PlusIcon size={18} aria-hidden />
            {t(texts.first)}
          </button>
        )}
      </div>
    </div>
  );
}

type ActionsProps<D> = {
  copy: (id: string, newId: string) => Promise<D>;
  remove: (id: string, version: number) => Promise<unknown>;
  texts: { copied: string; deleted: string; consequence: string; remove: string };
};

/** Copying and deleting work the same in the library and in an open document. */
export function useDocumentActions<D>({ copy, remove, texts }: ActionsProps<D>) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const notify = useNotify();
  const [deleting, setDeleting] = useState<DocumentInfo>();
  return {
    copy: async ({ id }: DocumentInfo) => {
      try {
        const made = await copy(id, crypto.randomUUID());
        notify(t(texts.copied));
        return made;
      } catch (error) {
        notify(errorText(asApiError(error)), "error");
      }
    },
    remove: setDeleting,
    question: (onDone: () => void) =>
      deleting && (
        <AskDelete
          title={t("studio.confirmDeleteNamed", { name: deleting.title })}
          body={<p>{t(texts.consequence)}</p>}
          action={t(texts.remove)}
          onClose={() => setDeleting(undefined)}
          onConfirm={async () => {
            await remove(deleting.id, deleting.version);
            notify(t(texts.deleted), "delete");
            onDone();
          }}
        />
      ),
  };
}
