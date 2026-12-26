"use client";

import { asApiError, Dialog, Dismiss, Form, text, useErrorText, useI18n } from "@imajilearn/ui";
import { ArrowRightIcon, CopyIcon, FileTextIcon, PencilLineIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { AskDelete, useNotify } from "../../notify";
import type { DocumentInfo } from "../documents/use-document";

type Actions = {
  rename: (exam: DocumentInfo, title: string) => Promise<void>;
  copy: (exam: DocumentInfo) => Promise<DocumentInfo>;
  remove: (exam: DocumentInfo) => Promise<void>;
};
type Props = { exams: DocumentInfo[]; onOpen: (id: string) => void; onChange: () => void; actions: Actions };

const orders: Record<string, (a: DocumentInfo, b: DocumentInfo) => number> = {
  newest: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  oldest: (a, b) => a.updatedAt.localeCompare(b.updatedAt),
  name: (a, b) => a.title.localeCompare(b.title, "id"),
};

export function ExamLibrary({ exams, onOpen, onChange, actions }: Props) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const notify = useNotify();
  const [query, setQuery] = useState("");
  const [grade, setGrade] = useState("");
  const [subject, setSubject] = useState("");
  const [order, setOrder] = useState("newest");
  const [asking, setAsking] = useState<{ what: "rename" | "delete"; exam: DocumentInfo }>();
  const shown = exams
    .filter(
      (exam) =>
        (!grade || String(exam.grade) === grade) && (!subject || exam.subject === subject) && `${exam.title} ${exam.subject}`.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(orders[order]);
  const close = () => setAsking(undefined);
  const copy = (exam: DocumentInfo) =>
    actions.copy(exam).then(
      ({ id }) => onOpen(id),
      (error: unknown) => notify(errorText(asApiError(error)), "error"),
    );
  return (
    <section className="exam-saved" aria-labelledby="exam-saved-title">
      <h2 id="exam-saved-title">{t("studio.savedExams")}</h2>
      <div className="exam-library-filters">
        <label className="exam-source-search">
          <SearchIcon size={18} aria-hidden />
          <input type="search" aria-label={t("studio.searchExams")} placeholder={t("studio.searchExams")} value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <select className="input" aria-label={t("studio.filterGrade")} value={grade} onChange={(event) => setGrade(event.target.value)}>
          <option value="">{t("studio.allGrades")}</option>
          {[1, 2, 3, 4, 5, 6].map((count) => (
            <option key={count} value={count}>
              {t("studio.gradeNumber", { count })}
            </option>
          ))}
        </select>
        <select className="input" aria-label={t("studio.filterSubject")} value={subject} onChange={(event) => setSubject(event.target.value)}>
          <option value="">{t("studio.allSubjects")}</option>
          {[...new Set(exams.map(({ subject }) => subject))].sort().map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select className="input" aria-label={t("studio.sortExamPapers")} value={order} onChange={(event) => setOrder(event.target.value)}>
          <option value="newest">{t("studio.newest")}</option>
          <option value="oldest">{t("studio.oldest")}</option>
          <option value="name">{t("studio.nameAZ")}</option>
        </select>
      </div>
      <div>
        {shown.map((exam) => (
          <article key={exam.id} className="exam-saved-item">
            <button type="button" className="exam-saved-open" onClick={() => onOpen(exam.id)}>
              <FileTextIcon size={25} aria-hidden />
              <span>
                <strong>{exam.title}</strong>
                <span>
                  {t("studio.gradeNumber", { count: exam.grade })} · {exam.items} {t("studio.questionsSuffix")}
                </span>
              </span>
              <ArrowRightIcon size={20} aria-hidden />
            </button>
            <div className="exam-library-actions">
              <button
                type="button"
                className="icon-btn"
                aria-label={t("studio.renameNamed", { name: exam.title })}
                title={t("studio.rename")}
                onClick={() => setAsking({ what: "rename", exam })}
              >
                <PencilLineIcon size={20} aria-hidden />
              </button>
              <button type="button" className="icon-btn" aria-label={t("studio.duplicateNamed", { name: exam.title })} title={t("studio.duplicate")} onClick={() => copy(exam)}>
                <CopyIcon size={20} aria-hidden />
              </button>
              <button
                type="button"
                className="icon-btn danger"
                aria-label={t("studio.deleteNamed", { name: exam.title })}
                title={t("studio.deleteExam")}
                onClick={() => setAsking({ what: "delete", exam })}
              >
                <Trash2Icon size={20} aria-hidden />
              </button>
            </div>
          </article>
        ))}
        {!shown.length && <p>{t("studio.noExamPapers")}</p>}
      </div>
      {asking?.what === "rename" && (
        <Dialog title={t("studio.renameExam")} className="rename-dialog" onClose={close}>
          <Form
            className="exam-rename"
            onSubmit={async (data) => {
              await actions.rename(asking.exam, text(data, "title"));
              close();
              onChange();
            }}
          >
            {({ busy }) => (
              <>
                <label htmlFor="exam-name">{t("studio.examName")}</label>
                <input id="exam-name" name="title" data-autofocus required maxLength={120} defaultValue={asking.exam.title} readOnly={busy} />
                <footer>
                  <Dismiss disabled={busy} />
                  <button className="btn btn-primary" disabled={busy}>
                    {t(busy ? "studio.saving" : "studio.save")}
                  </button>
                </footer>
              </>
            )}
          </Form>
        </Dialog>
      )}
      {asking?.what === "delete" && (
        <AskDelete
          title={t("studio.confirmDeleteExam")}
          body={<p>{t("studio.deleteExamConsequence")}</p>}
          action={t("studio.deleteExam")}
          onClose={close}
          onConfirm={async () => {
            await actions.remove(asking.exam);
            notify(t("studio.examDeleted"), "delete");
            onChange();
          }}
        />
      )}
    </section>
  );
}
