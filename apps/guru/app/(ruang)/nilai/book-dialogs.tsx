"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { Dialog, Dismiss, Form, SelectField, text, TextArea, TextField, useI18n } from "@imajilearn/ui";
import { SparklesIcon } from "lucide-react";
import { useState } from "react";
import type { BookPath } from "../../classwork/book-choice";
import { kinds, maxScoreLimit, type Assessment, type Book, type Kind } from "../../classwork/cells";
import { useToday } from "../../classwork/shell";
import { SourcePicker, type SourceKind } from "../../classwork/source-document";
import { AskDelete } from "../../notify";
import { useAchievement, useSuggestion } from "../../classwork/achievement";

type Student = Schemas["Student"];
type Grade = Schemas["StudentGrade"];
type Common = { path: BookPath; onClose: () => void; onSaved: (book: Book, message: string, tone?: "delete") => void };

const columnsUrl = "/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}/assessments" as const;

export function AssessmentDialog({ path, book, assessment, onClose, onSaved }: Common & { book: Book; assessment?: Assessment }) {
  const { t } = useI18n();
  const today = useToday();
  // The same ID goes out again after a failed request, so a retry never adds a second column.
  const [newId] = useState(() => crypto.randomUUID());
  const [kind, setKind] = useState<Kind>(assessment?.kind ?? "SUMATIF_LM");
  const [title, setTitle] = useState(assessment?.title ?? "");
  const [objective, setObjective] = useState(assessment?.objective ?? "");
  const [maxScore, setMaxScore] = useState(String(assessment?.maxScore ?? 100));
  // A link to a deleted document has no kind. It stays until the teacher picks something else.
  const [source, setSource] = useState<{ kind?: SourceKind; id?: string }>({ kind: assessment?.documentKind || undefined, id: assessment?.documentId ?? undefined });
  const taken = (item: Kind) => (item === "PTS" || item === "PAS") && book.assessments.some((other) => other.kind === item);
  const save = async (data: FormData) => {
    const body = { kind, title: title.trim(), objective: objective.trim(), maxScore: Number(maxScore), day: text(data, "day"), documentId: source.id ?? null };
    const next = await call(
      assessment
        ? api.PUT(`${columnsUrl}/{assessmentId}`, { params: { path: { ...path, assessmentId: assessment.id } }, body: { ...body, version: assessment.version } })
        : api.POST(columnsUrl, { params: { path }, body: { ...body, id: newId } }),
    );
    onSaved(next, assessment ? t("class.assessmentColumnUpdated") : t("class.columnAdded", { title: body.title }));
  };
  return (
    <Dialog title={t(assessment ? "class.editAssessmentColumn" : "class.addAssessmentColumn")} onClose={onClose}>
      <Form className="dialog-form" onSubmit={save}>
        {({ busy, field }) => (
          <>
            {!assessment && (
              <SelectField label={t("class.assessmentType")} value={kind} onChange={(event) => setKind(event.target.value as Kind)} error={field("kind")}>
                {kinds.map((item) => (
                  <option key={item} value={item} disabled={taken(item)}>
                    {t(`kind.${item}`)}
                    {taken(item) && t("class.alreadyExists")}
                  </option>
                ))}
              </SelectField>
            )}
            <TextField
              label={t("class.assessmentTitle")}
              required
              maxLength={120}
              placeholder={t("class.eGSimpleFractionsSummativeAssessment")}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              error={field("title")}
              data-autofocus
            />
            <TextField
              label={`${t("class.learningObjectiveTopic")} ${t(kind === "SUMATIF_LM" ? "class.required" : "class.optional")}`}
              required={kind === "SUMATIF_LM"}
              maxLength={200}
              placeholder={t("class.eGCompareAndOrderFractions")}
              value={objective}
              onChange={(event) => setObjective(event.target.value)}
              error={field("objective")}
            />
            <div className="form-pair">
              <TextField
                label={`${t("class.maximumScore1")}${maxScoreLimit})`}
                type="number"
                min={1}
                max={maxScoreLimit}
                required
                value={maxScore}
                onChange={(event) => setMaxScore(event.target.value)}
                error={field("maxScore")}
              />
              <TextField label={t("class.assessmentDate")} name="day" type="date" required defaultValue={assessment?.day ?? today} error={field("day")} />
            </div>
            <SourcePicker
              kind={source.kind}
              id={source.id}
              onChange={(kind, id) => setSource({ kind, id })}
              onPropose={(proposal) => {
                // What the teacher typed stays.
                setTitle((typed) => typed || proposal.title);
                setObjective((typed) => typed || proposal.objective?.slice(0, 200) || "");
                if (proposal.maxScore && proposal.maxScore <= maxScoreLimit) setMaxScore(String(Math.max(1, Math.round(proposal.maxScore))));
              }}
            />
            <footer>
              <Dismiss disabled={busy} />
              <button className="btn btn-primary" disabled={busy}>
                {t(busy ? "class.saving" : "class.saveColumn")}
              </button>
            </footer>
          </>
        )}
      </Form>
    </Dialog>
  );
}

export function DeleteAssessment({ path, assessment, onClose, onSaved }: Common & { assessment: Assessment }) {
  const { t } = useI18n();
  return (
    <AskDelete
      title={t("class.deleteNamed", { title: assessment.title })}
      body={<p>{t("class.allStudentGradesInThisAssessmentColumnWillBePermanently")}</p>}
      action={t("class.deleteColumn1084")}
      onClose={onClose}
      onConfirm={async () => {
        const next = await call(api.DELETE(`${columnsUrl}/{assessmentId}`, { params: { path: { ...path, assessmentId: assessment.id }, query: { version: assessment.version } } }));
        onSaved(next, t("class.columnDeleted", { title: assessment.title }), "delete");
      }}
    />
  );
}

const descriptionLimit = 500;

export function DescriptionDialog({ path, student, grade, onClose, onSaved }: Common & { student: Student; grade: Grade }) {
  const { t } = useI18n();
  const suggestion = useSuggestion()(grade);
  const current = useAchievement()(grade);
  const [typed, setTyped] = useState(current);
  const save = async () => {
    const next = await call(
      api.PUT("/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}/descriptions/{studentId}", {
        params: { path: { ...path, studentId: student.id } },
        // The untouched suggestion is not stored, so it keeps following the scores.
        body: { version: grade.descriptionVersion, text: typed.trim() === suggestion ? "" : typed },
      }),
    );
    onSaved(next, t("class.miniReportDescriptionSaved"));
  };
  return (
    <Dialog title={`${t("class.achievementDescription")} ${student.name}`} onClose={onClose}>
      <Form className="dialog-form" onSubmit={save}>
        {({ busy, field }) => (
          <>
            <div className="row-between">
              <button type="button" className="btn" disabled={!suggestion} onClick={() => setTyped(suggestion)}>
                <SparklesIcon size={16} aria-hidden />
                {t("class.useSuggestedDescription")}
              </button>
              <span className="quiet">{t("class.characterCount", { count: typed.length, max: descriptionLimit })}</span>
            </div>
            <TextArea
              label={t("class.achievementDescription1647")}
              maxLength={descriptionLimit}
              placeholder={t("class.clearTheTextToUseTheAutomaticTemplateAgain")}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              error={field("text")}
              data-autofocus
            />
            <footer>
              <Dismiss disabled={busy} />
              <button className="btn btn-primary" disabled={busy}>
                {t(busy ? "class.saving" : "class.saveDescription")}
              </button>
            </footer>
          </>
        )}
      </Form>
    </Dialog>
  );
}

export function Calculation({ student, grade, onClose }: { student: Student; grade: Grade; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog title={`${t("class.gradeCalculation")} ${student.name}`} onClose={onClose}>
      <div className="dialog-form">
        <div className="table-frame">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t("class.assessmentType")}</th>
                <th scope="col">{t("class.count")}</th>
                <th scope="col">{t("class.average")}</th>
                <th scope="col">{t("class.weight")}</th>
                <th scope="col">{t("class.effectiveWeight")}</th>
              </tr>
            </thead>
            <tbody>
              {grade.kinds.map((entry) => (
                <tr key={entry.kind}>
                  <td>{t(`kind.${entry.kind}`)}</td>
                  <td className="num">{entry.count}</td>
                  <td className="num">{entry.average ?? "—"}</td>
                  <td className="num">{entry.weight}%</td>
                  <td className="num">{entry.share}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="calculation-result">
          <span>
            {t("class.beforeRounding")} {grade.exact ?? "—"}
          </span>
          <span>
            {t("class.finalGradeRounded")} {grade.rounded ?? "—"}
          </span>
        </p>
        <footer>
          <Dismiss className="btn btn-primary">{t("close")}</Dismiss>
        </footer>
      </div>
    </Dialog>
  );
}
