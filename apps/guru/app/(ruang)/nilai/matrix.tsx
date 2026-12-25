"use client";

import type { Schemas } from "@imajilearn/api-client";
import { dayText, useI18n } from "@imajilearn/ui";
import { CalculatorIcon, CheckIcon, ExternalLinkIcon, PencilLineIcon, Trash2Icon } from "lucide-react";
import { cellProblem, kinds, remediable, savedCell, type Assessment, type Book, type Cell, type Drafts } from "../../classwork/cells";
import Link from "next/link";
import { useAchievement } from "../../classwork/achievement";
import { sourceHref } from "../../classwork/source-document";
import type { OpenDialog } from "./open-book";

type Student = Schemas["Student"];
type Grade = Schemas["StudentGrade"];
type Props = {
  /** Holds the saved scores. The numbers on screen come from view, which also counts the drafts. */
  book: Book;
  view: Book;
  drafts: Drafts;
  saving?: string;
  onEdit: (assessmentId: string, studentId: string, cell: Cell) => void;
  onSave: (assessment: Assessment) => void;
  onOpen: (dialog: OpenDialog) => void;
};

const pill: Record<Grade["status"], string> = { TUNTAS: "is-pass", PERLU_REMEDIAL: "is-remedial", PENGAYAAN: "is-enrichment", BELUM_ADA_NILAI: "is-empty" };

export function Matrix({ book, view, drafts, saving, onEdit, onSave, onOpen }: Props) {
  const { t, lang } = useI18n();
  const weighted = kinds.filter((kind) => view.settings.weights[kind] > 0);
  const grades = new Map(view.grades.map((grade) => [grade.studentId, grade]));
  return (
    <div className="matrix-frame" role="region" aria-label={t("class.gradebookTable")} tabIndex={0}>
      <table className="matrix">
        <thead>
          <tr>
            <th scope="col" className="is-sticky-no">
              {t("class.no")}
            </th>
            <th scope="col" className="is-sticky-name">
              {t("class.studentName")}
            </th>
            {book.assessments.map((item) => (
              <th key={item.id} scope="col">
                <ColumnHead item={item} dirty={Boolean(drafts[item.id])} saving={saving} onSave={onSave} onOpen={onOpen} />
              </th>
            ))}
            {weighted.map((kind) => (
              <th key={kind} scope="col">
                {t("class.average")}
                <br />
                {t(`kind.${kind}`)}
              </th>
            ))}
            <th scope="col">{t("class.finalGrade")}</th>
            <th scope="col">{t("class.status")}</th>
            <th scope="col">{t("class.miniReportDescription")}</th>
          </tr>
        </thead>
        <tbody>
          {book.students.map((student) => {
            const grade = grades.get(student.id);
            if (!grade) return null;
            return (
              <tr key={student.id}>
                <td className="is-sticky-no num strong">{student.rollNumber}</td>
                <th scope="row" className="is-sticky-name">
                  {student.name}
                  {student.leftOn && (
                    <span className="pill is-left">
                      {t("class.left")} {dayText(student.leftOn, lang)}
                    </span>
                  )}
                </th>
                {book.assessments.map((item) => (
                  <td key={item.id}>
                    <CellEditor
                      item={item}
                      name={student.name}
                      cell={drafts[item.id]?.[student.id] ?? savedCell(book, item.id, student.id)}
                      rounded={grade.cells[item.id]?.rounded ?? null}
                      disabled={saving === item.id}
                      onChange={(cell) => onEdit(item.id, student.id, cell)}
                    />
                  </td>
                ))}
                {weighted.map((kind) => (
                  <td key={kind} className="num is-average">
                    {grade.kinds.find((entry) => entry.kind === kind)?.average ?? "—"}
                  </td>
                ))}
                <Result student={student} grade={grade} onOpen={onOpen} />
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type HeadProps = Pick<Props, "saving" | "onSave" | "onOpen"> & { item: Assessment; dirty: boolean };

function ColumnHead({ item, dirty, saving, onSave, onOpen }: HeadProps) {
  const { t, lang } = useI18n();
  return (
    <div className="col-head">
      <div className="col-head-top">
        <span className="col-kind">{t(`kind.${item.kind}`)}</span>
        <div className="col-tools">
          <button
            type="button"
            className="icon-btn"
            aria-label={t("class.editColumnNamed", { title: item.title })}
            title={t("class.editColumn1074")}
            onClick={() => onOpen({ kind: "assessment", assessment: item })}
          >
            <PencilLineIcon size={14} aria-hidden />
          </button>
          <button
            type="button"
            className="icon-btn is-danger"
            aria-label={t("class.deleteColumnNamed", { title: item.title })}
            title={t("class.deleteColumn1084")}
            onClick={() => onOpen({ kind: "delete", assessment: item })}
          >
            <Trash2Icon size={14} aria-hidden />
          </button>
        </div>
      </div>
      <span className="col-title">{item.title}</span>
      <span className="col-meta">
        {dayText(item.day, lang)} {t("class.max")} {item.maxScore}
      </span>
      {item.objective && (
        <span className="col-meta">
          {t("class.objective")} {item.objective}
        </span>
      )}
      {item.documentKind && item.documentId ? (
        <Link href={sourceHref(item.documentKind, item.documentId)} className={`col-source is-${item.documentKind}`}>
          {t(item.documentKind === "exam" ? "class.viewExam" : "class.viewStudentWorksheetLkpd")} <ExternalLinkIcon size={12} aria-hidden />
        </Link>
      ) : (
        item.documentId && <span className="col-meta is-lost">{t("class.sourceDocumentDeleted")}</span>
      )}
      {dirty && (
        <button type="button" className="col-save-btn" disabled={Boolean(saving)} onClick={() => onSave(item)}>
          <CheckIcon size={13} aria-hidden />
          {t(saving === item.id ? "class.saving" : "class.saveColumn")}
        </button>
      )}
    </div>
  );
}

type CellProps = { item: Assessment; name: string; cell: Cell; rounded: number | null; disabled: boolean; onChange: (cell: Cell) => void };

function CellEditor({ item, name, cell, rounded, disabled, onChange }: CellProps) {
  const { t } = useI18n();
  const problem = cellProblem(cell, item.maxScore);
  const look = problem ? " is-invalid" : "";
  return (
    <div className="cell-editor">
      <div className="cell-inputs">
        <input
          className={`score${look}`}
          inputMode="decimal"
          aria-label={t("class.scoreFor", { title: item.title, name })}
          aria-invalid={Boolean(problem)}
          placeholder="0–100"
          disabled={disabled || cell.excused}
          value={cell.score}
          onChange={(event) => onChange({ ...cell, score: event.target.value })}
        />
        {remediable(item.kind) && (
          <input
            className={`score is-remedial${look}`}
            inputMode="decimal"
            aria-label={t("class.remedialScoreFor", { title: item.title, name })}
            title={t("class.remedialScore")}
            placeholder={t("class.rem")}
            // It stays open while it holds a value, so that a remedial without its first score can be cleared.
            disabled={disabled || cell.excused || (!cell.score.trim() && !cell.remedial)}
            value={cell.remedial}
            onChange={(event) => onChange({ ...cell, remedial: event.target.value })}
          />
        )}
      </div>
      <div className="cell-bottom">
        <label className="excused">
          <input
            type="checkbox"
            checked={cell.excused}
            disabled={disabled}
            onChange={(event) => onChange(event.target.checked ? { score: "", remedial: "", excused: true } : { ...cell, excused: false })}
          />
          {t("class.excused")}
        </label>
        <span className="cell-eff" title={t("class.effectiveScoreOutOf100")}>
          {cell.excused ? t("class.excused") : rounded === null ? "—" : `= ${rounded}`}
        </span>
      </div>
      {problem && (
        <span className="cell-error">{t(`gradeValidation.${problem.reason}`, { type: problem.type ? t(`gradeValidation.${problem.type}`) : "", max: item.maxScore })}</span>
      )}
    </div>
  );
}

function Result({ student, grade, onOpen }: { student: Student; grade: Grade; onOpen: Props["onOpen"] }) {
  const { t } = useI18n();
  const achievement = useAchievement();
  const missing = grade.missingKinds.map((kind) => t(`kind.${kind}`)).join(", ");
  const provisional = grade.rounded !== null && missing !== "";
  const description = achievement(grade);
  return (
    <>
      <td>
        <div className="final-cell">
          <div className="final-score">
            <span>{grade.rounded ?? "—"}</span>
            {provisional && (
              <span className="pill is-provisional" title={t("class.missingKinds", { kinds: missing })}>
                {t("class.provisional")}
              </span>
            )}
            <button
              type="button"
              className="icon-btn"
              aria-label={t("class.gradeCalculationFor", { name: student.name })}
              title={t("class.viewGradeCalculation")}
              onClick={() => onOpen({ kind: "calculation", studentId: student.id })}
            >
              <CalculatorIcon size={14} aria-hidden />
            </button>
          </div>
          {grade.reason && <span className="final-reason">{t(grade.reason === "NO_SCORES" ? "class.noGradesYet" : "class.only0WeightScores")}</span>}
          {provisional && (
            <span className="final-reason">
              {t("class.missing1252")} {missing}
            </span>
          )}
        </div>
      </td>
      <td>
        <span className={`pill ${pill[grade.status]}`}>{t(`gradeStatus.${grade.status}`)}</span>
      </td>
      <td>
        <div className="desc-cell">
          <p className={description ? "desc-text" : "desc-text is-blank"}>{description || t("class.noDescriptionYet")}</p>
          <button
            type="button"
            className="btn btn-small"
            aria-label={t("class.editDescriptionFor", { name: student.name })}
            onClick={() => onOpen({ kind: "description", studentId: student.id })}
          >
            <PencilLineIcon size={13} aria-hidden />
            {t("class.edit")}
          </button>
        </div>
      </td>
    </>
  );
}
