"use client";

import { useI18n } from "@imajilearn/ui";
import { PlusIcon, TriangleAlertIcon } from "lucide-react";
import { Cards, LimitedField, Lines, ProblemText, RemoveButton, replaced, SectionHead, without } from "./fields";
import { counts, limits, panelCounts, templateNames, wordLength, type Body, type Grid, type Panel, type Problems, type Section, type Template } from "./worksheet";

type Props = { body: Body; problems: Problems; onChange: (patch: Partial<Body>) => void };

const fresh = () => crypto.randomUUID();

export function WorksheetEditor({ grid, grade, ...props }: Props & { grid: Grid; grade: number }) {
  const { crossword, foldable, matching, labeling, observation } = props.body;
  if (crossword) return <CrosswordEditor {...props} section={crossword} grid={grid} grade={grade} />;
  if (foldable) return <FoldableEditor {...props} section={foldable} />;
  if (matching) return <MatchingEditor {...props} section={matching} />;
  if (labeling) return <LabelingEditor {...props} section={labeling} />;
  if (observation) return <ObservationEditor {...props} section={observation} />;
  return null;
}

function Instruction({ body, problems, onChange }: Props) {
  const plain = body.type === "crossword";
  const { t } = useI18n();
  return (
    <LimitedField
      className={`lkpd-field${plain ? " lkpd-plain" : ""}`}
      label={t("studio.worksheetInstructions")}
      value={body.instruction}
      onChange={(instruction) => onChange({ instruction })}
      limit={limits.instruction}
      problem={problems.instruction}
      lines={74}
    />
  );
}

function Notes({ body, problems, onChange }: Props) {
  const { t } = useI18n();
  return (
    <LimitedField
      className="lkpd-editor-section lkpd-notes"
      label={t("studio.teacherNotes")}
      placeholder={t("studio.teacherNotesPlaceholder")}
      value={body.notes}
      onChange={(notes) => onChange({ notes })}
      limit={limits.notes}
      problem={problems.notes}
      lines={74}
    />
  );
}

function BankChoice({ label, body, onChange }: Pick<Props, "body" | "onChange"> & { label: string }) {
  return (
    <label className="lkpd-checkbox-row">
      <input type="checkbox" checked={body.wordBank} onChange={(event) => onChange({ wordBank: event.target.checked })} />
      <span>{label}</span>
    </label>
  );
}

function CrosswordEditor({ section, grid, grade, ...props }: Props & { section: Section<"crossword">; grid: Grid; grade: number }) {
  const { t } = useI18n();
  const { problems, onChange } = props;
  const { entries, spares } = section;
  const set = (next: typeof entries, spare = spares) => onChange({ crossword: { ...section, entries: next, spares: spare } });
  const [shortest, longest] = wordLength(grade);
  const left = grid.leftovers.flatMap(({ id, reason }) => {
    const entry = entries.find((entry) => entry.id === id);
    return entry ? [{ id, reason, answer: entry.answer }] : [];
  });
  const full = entries.length >= limits.words;
  const size = `${grid.width}×${grid.height}`;
  return (
    <>
      <Instruction {...props} />
      <BankChoice {...props} label={t("studio.showWordBank")} />
      {left.length > 0 && (
        <div className="lkpd-warning-banner" role="alert">
          <strong>
            <TriangleAlertIcon size={16} aria-hidden /> {left.length} {t("studio.wordsDoNotFitStart")}
            {size}
            {t("studio.gridMaxSuffix")}
          </strong>
          <ul>
            {left.map(({ id, reason, answer }) => (
              <li key={id}>
                <strong>{answer || t("studio.emptyAnswer")}</strong>: {t(`studio.crosswordReasons.${reason}`)}.
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="lkpd-entries-header">
        <span className="lkpd-save-badge">
          {t("studio.wordListStart")}
          {entries.length}/{limits.words}
          {t("studio.wordListGrid")} {size}
        </span>
        <button type="button" className="btn" disabled={full} onClick={() => set([...entries, { id: fresh(), answer: "", clue: "", evidence: "" }])}>
          <PlusIcon size={16} aria-hidden />
          {t("studio.addWord")}
        </button>
      </div>
      <p className="lkpd-field-meta">
        {t("studio.recommendedWordLengthForGrade")} {grade}: {shortest}–{longest} {t("studio.wordLengthMaxSuffix")}
      </p>
      <div className="lkpd-entries-list">
        {entries.map((entry, i) => (
          <div key={entry.id} className={`lkpd-entry-card${left.some(({ id }) => id === entry.id) ? " is-unplaced" : ""}`}>
            <div className="lkpd-entry-row">
              <input
                aria-label={t("studio.wordAnswerNumber", { count: i + 1 })}
                maxLength={40}
                placeholder={t("studio.answerUppercase")}
                value={entry.answer}
                onChange={(event) => set(replaced(entries, i, { ...entry, answer: event.target.value }))}
              />
              <RemoveButton
                label={t("studio.deleteWordNumber", { count: entry.answer || i + 1 })}
                title={t("studio.deleteWord")}
                disabled={entries.length <= 1}
                onClick={() => set(without(entries, i))}
              />
            </div>
            <textarea
              aria-label={t("studio.wordClueNumber", { count: i + 1 })}
              maxLength={300}
              placeholder={t("studio.wordCluePlaceholder")}
              value={entry.clue}
              onChange={(event) => set(replaced(entries, i, { ...entry, clue: event.target.value }))}
            />
            <ProblemText problem={problems[`entries.${i}.answer`]} />
          </div>
        ))}
      </div>
      {spares.length > 0 && (
        <div className="lkpd-spare-box">
          <span className="lkpd-save-badge">{t("studio.suggestedSourceWords")}</span>
          <div className="lkpd-spare-chips">
            {spares.map((spare, i) => (
              <button key={spare.id} type="button" className="lkpd-spare-chip" disabled={full} onClick={() => set([...entries, spare], without(spares, i))}>
                <PlusIcon size={14} aria-hidden />
                {spare.answer}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

const panelLabels: [keyof Panel & keyof (typeof limits)["panels"]["flap3"], string][] = [
  ["frontTitle", "studio.foldableFrontTitle"],
  ["frontPrompt", "studio.foldableFrontPrompt"],
  ["insideTitle", "studio.foldableInsideSubtitle"],
  ["insideText", "studio.foldablePanelContent"],
  ["answer", "studio.foldableContentKey"],
];

function FoldableEditor({ section, ...props }: Props & { section: Section<"foldable"> }) {
  const { t } = useI18n();
  const { body, problems, onChange } = props;
  const template = body.template as Template;
  const limit = panelCounts[template];
  const flexible = limit.min < limit.max;
  const { panels, steps, questions, rubric } = section;
  const set = (patch: Partial<typeof section>) => onChange({ foldable: { ...section, ...patch } });
  return (
    <>
      <Instruction {...props} />
      <Cards
        title={`${t("studio.panel")} ${templateNames[template]} (${panels.length}${flexible ? `/${limit.max}` : ""})`}
        add={
          flexible
            ? {
                label: t("studio.addPanel"),
                item: () => ({ id: fresh(), frontTitle: t("studio.panelNumber", { count: panels.length + 1 }), frontPrompt: "", insideTitle: "", insideText: "", answer: "" }),
              }
            : undefined
        }
        items={panels}
        onChange={(panels) => set({ panels })}
        limit={limit}
        name={(number) => `${t("studio.panel")} ${number}`}
        remove={{ label: (count) => t("studio.deletePanelNumber", { count }), title: t("studio.deletePanel") }}
        problems={problems}
        path="panels"
      >
        {(panel, change, problem) =>
          panelLabels.map(([field, label]) => (
            <LimitedField
              key={field}
              label={`${t(label)}${field === "frontTitle" ? " *" : ""}`}
              value={panel[field]}
              onChange={(value) => change({ [field]: value })}
              limit={limits.panels[template][field]}
              problem={problem(field)}
              lines={field === "insideText" || field === "answer" ? 62 : undefined}
            />
          ))
        }
      </Cards>
      <Lines
        title={t("studio.assemblySteps")}
        values={steps}
        onChange={(steps) => set({ steps })}
        limit={limits.assembly}
        placeholder={t("studio.assemblyStepPlaceholder")}
        add={t("studio.addStep")}
        item={t("studio.itemNames.step")}
        problems={problems}
        path="steps"
      />
      <Notes {...props} />
      <Lines
        title={t("studio.guidingQuestions")}
        values={questions}
        onChange={(questions) => set({ questions })}
        limit={limits.guide}
        placeholder={t("studio.guidingQuestionPlaceholder")}
        add={t("studio.addPrompt")}
        item={t("studio.itemNames.question")}
        problems={problems}
        path="questions"
      />
      <Lines
        title={t("studio.shortRubric")}
        values={rubric}
        onChange={(rubric) => set({ rubric })}
        limit={limits.guide}
        placeholder={t("studio.rubricCriterionPlaceholder")}
        add={t("studio.addCriterion")}
        item={t("studio.itemNames.criterion")}
        problems={problems}
        path="rubric"
      />
    </>
  );
}

function MatchingEditor({ section: { pairs }, ...props }: Props & { section: Section<"matching"> }) {
  const { t } = useI18n();
  const limit = counts.matching;
  return (
    <>
      <Instruction {...props} />
      <Notes {...props} />
      <Cards
        title={`${t("studio.pairCountStart")}${pairs.length}/${limit.max})`}
        add={{ label: t("studio.addPair"), item: () => ({ id: fresh(), left: "", right: "" }) }}
        items={pairs}
        onChange={(pairs) => props.onChange({ matching: { pairs } })}
        limit={limit}
        name={(number) => `${t("studio.pair")} ${number}`}
        remove={{ label: (count) => t("studio.deletePairNumber", { count }), title: t("studio.deletePair") }}
        problems={props.problems}
        path="pairs"
      >
        {(pair, change, problem) => (
          <>
            <LimitedField
              label={t("studio.leftColumnRequired")}
              placeholder={t("studio.leftColumnPlaceholder")}
              value={pair.left}
              onChange={(left) => change({ left })}
              limit={limits.left}
              problem={problem("left")}
            />
            <LimitedField
              label={t("studio.rightMatchRequired")}
              placeholder={t("studio.rightMatchPlaceholder")}
              value={pair.right}
              onChange={(right) => change({ right })}
              limit={limits.right}
              problem={problem("right")}
            />
          </>
        )}
      </Cards>
    </>
  );
}

function LabelingEditor({ section, ...props }: Props & { section: Section<"labeling"> }) {
  const { t } = useI18n();
  const { problems, onChange } = props;
  const { title, caption, labels } = section;
  const limit = counts.labeling;
  const set = (patch: Partial<typeof section>) => onChange({ labeling: { ...section, ...patch } });
  return (
    <>
      <LimitedField
        className="lkpd-field"
        label={t("studio.diagramTitle")}
        placeholder={t("studio.diagramTitleExample")}
        value={title}
        onChange={(title) => set({ title })}
        limit={limits.pictureTitle}
        problem={problems.title}
      />
      <LimitedField
        className="lkpd-field"
        label={t("studio.diagramCaption")}
        placeholder={t("studio.diagramCaptionPlaceholder")}
        value={caption}
        onChange={(caption) => set({ caption })}
        limit={limits.pictureCaption}
        problem={problems.caption}
        lines={68}
      />
      <BankChoice {...props} label={t("studio.showLabelBank")} />
      <Cards
        title={`${t("studio.labelListStart")}${labels.length}/${limit.max})`}
        add={{ label: t("studio.addLabel"), item: () => ({ id: fresh(), answer: "", clue: "" }) }}
        items={labels}
        onChange={(labels) => set({ labels })}
        limit={limit}
        name={(number) => `${t("studio.number")} ${number}`}
        remove={{ label: (count) => t("studio.deleteLabelNumber", { count }), title: t("studio.deleteLabel") }}
        problems={problems}
        path="labels"
      >
        {(label, change, problem) => (
          <>
            <LimitedField
              label={t("studio.labelAnswerRequired")}
              placeholder={t("studio.partNamePlaceholder")}
              value={label.answer}
              onChange={(answer) => change({ answer })}
              limit={limits.labelAnswer}
              problem={problem("answer")}
            />
            <LimitedField
              label={t("studio.partClue")}
              placeholder={t("studio.partCluePlaceholder")}
              value={label.clue}
              onChange={(clue) => change({ clue })}
              limit={limits.labelClue}
              problem={problem("clue")}
            />
          </>
        )}
      </Cards>
      <Instruction {...props} />
      <Notes {...props} />
    </>
  );
}

function ObservationEditor({ section, ...props }: Props & { section: Section<"observation"> }) {
  const { t } = useI18n();
  const { problems, onChange } = props;
  const { objective, supplies, steps, columns, rows, examples, questions } = section;
  const set = (patch: Partial<typeof section>) => onChange({ observation: { ...section, ...patch } });
  const isEmpty = (row: string[]) => row.every((cell) => !cell.trim());
  return (
    <>
      <LimitedField
        className="lkpd-field"
        label={t("studio.observationObjectiveRequired")}
        value={objective}
        onChange={(objective) => set({ objective })}
        limit={limits.objective}
        problem={problems.objective}
        lines={74}
      />
      <Lines
        title={t("studio.supplies")}
        values={supplies}
        onChange={(supplies) => set({ supplies })}
        limit={limits.supplies}
        placeholder={t("studio.supplyPlaceholder")}
        add={t("studio.addSupply")}
        item={t("studio.itemNames.supply")}
        problems={problems}
        path="supplies"
      />
      <Lines
        title={t("studio.activitySteps")}
        values={steps}
        onChange={(steps) => set({ steps })}
        limit={limits.steps}
        placeholder={t("studio.observationStepPlaceholder")}
        add={t("studio.addStep")}
        item={t("studio.itemNames.step")}
        problems={problems}
        path="steps"
      />
      <Lines
        title={t("studio.observationColumns")}
        values={columns}
        // The example rows keep one cell for every column.
        onChange={(next, removed) =>
          set({ columns: next, examples: examples.map((row) => (removed !== undefined ? without(row, removed) : next.length > columns.length ? [...row, ""] : row)) })
        }
        limit={limits.columns}
        placeholder={t("studio.tableColumnPlaceholder")}
        add={t("studio.addColumn")}
        item={t("studio.itemNames.column")}
        problems={problems}
        path="columns"
      />
      <div className="lkpd-field">
        <label htmlFor="lkpd-edit-row-count">
          {t("studio.studentTableRowsStart")}
          {limits.rows.min}–{limits.rows.max})
        </label>
        <select
          id="lkpd-edit-row-count"
          className="input"
          value={rows}
          onChange={(event) => {
            const rows = Number(event.target.value);
            // Empty rows go silently. A filled one stays until the teacher removes it.
            set({ rows, examples: examples.slice(rows).every(isEmpty) ? examples.slice(0, rows) : examples });
          }}
        >
          {Array.from({ length: limits.rows.max - limits.rows.min + 1 }, (_, i) => limits.rows.min + i).map((count) => (
            <option key={count} value={count}>
              {count} {t("studio.rowsSuffix")}
            </option>
          ))}
        </select>
      </div>
      <div className="lkpd-editor-section">
        <SectionHead
          title={`${t("studio.teacherExampleRowsStart")}${examples.length}/${rows})`}
          add={t("studio.addExampleRow")}
          full={examples.length >= rows}
          onAdd={() => set({ examples: [...examples, columns.map(() => "")] })}
        />
        <ProblemText problem={problems.examples} />
        <div className="lkpd-entries-list">
          {examples.map((row, i) => (
            <div key={i} className="lkpd-sample-row-card">
              <div className="lkpd-sample-row-head">
                <strong>
                  {t("studio.exampleRow")} {i + 1}
                </strong>
                <RemoveButton label={t("studio.deleteExampleRowNumber", { count: i + 1 })} title={t("studio.deleteRow")} onClick={() => set({ examples: without(examples, i) })} />
              </div>
              <div className="lkpd-sample-row-cells">
                {columns.map((column, n) => (
                  <div key={n} className="lkpd-panel-field">
                    <label htmlFor={`lkpd-sample-${i}-${n}`}>{column.trim() || t("studio.columnNumber", { count: n + 1 })}</label>
                    <input
                      id={`lkpd-sample-${i}-${n}`}
                      placeholder={t("studio.exampleEntryPlaceholder")}
                      value={row[n] ?? ""}
                      onChange={(event) => set({ examples: replaced(examples, i, replaced(row, n, event.target.value)) })}
                    />
                    <ProblemText problem={problems[`examples.${i}.${n}`]} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <Cards
        title={`${t("studio.reflectionQuestionsStart")}${questions.length}/${counts.observation.max})`}
        add={{ label: t("studio.addPrompt"), item: () => ({ id: fresh(), prompt: "", answer: "" }) }}
        items={questions}
        onChange={(questions) => set({ questions })}
        limit={counts.observation}
        name={(number) => `${t("studio.prompt")} ${number}`}
        remove={{ label: (count) => t("studio.deleteQuestionNumber", { count }), title: t("studio.deleteQuestion") }}
        problems={problems}
        path="questions"
      >
        {(question, change, problem) => (
          <>
            <LimitedField
              label={t("studio.promptRequired")}
              placeholder={t("studio.reflectionPlaceholder")}
              value={question.prompt}
              onChange={(prompt) => change({ prompt })}
              limit={limits.prompt}
              problem={problem("prompt")}
              lines={62}
            />
            <LimitedField
              label={t("studio.answerKey")}
              placeholder={t("studio.answerKeyPlaceholder")}
              value={question.answer}
              onChange={(answer) => change({ answer })}
              limit={limits.promptAnswer}
              problem={problem("answer")}
              lines={62}
            />
          </>
        )}
      </Cards>
      <Instruction {...props} />
      <Notes {...props} />
    </>
  );
}
