"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import type { ReactNode } from "react";

type Worksheet = Schemas["StudentWorksheet"];

/** What a student needs next to the printed sheet. */
export function WorksheetView({ worksheet }: { worksheet: Worksheet }) {
  const { t } = useI18n();
  return (
    <div className={`room-worksheet is-${worksheet.type}`}>
      {worksheet.instruction && (
        <p className="room-muted">
          <strong>{t("room.worksheetInstructions")}</strong> {worksheet.instruction}
        </p>
      )}
      <Body worksheet={worksheet} />
    </div>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <div>
    <strong>{title}</strong>
    {children}
  </div>
);

const Words = ({ words }: { words: string[] }) => (
  <div className="room-pills">
    {words.map((word) => (
      <span key={word} className="room-pill is-info">
        {word}
      </span>
    ))}
  </div>
);

const Lines = ({ lines }: { lines: string[] }) => lines.map((line, index) => <li key={index}>{line}</li>);

function Body({ worksheet }: { worksheet: Worksheet }) {
  const { t } = useI18n();
  const { type, wordBank, clues, steps, panels, left, right, labels, observation } = worksheet;
  if (type === "crossword") {
    return (
      <>
        {wordBank.length > 0 && (
          <Part title={t("room.wordBank")}>
            <Words words={wordBank} />
          </Part>
        )}
        <Part title={t("room.crosswordClues")}>
          <ul>
            {clues.map(({ number, down, length, clue }) => (
              <li key={`${number}${down}`}>
                <strong>
                  {number}. ({t(down ? "room.down" : "room.across")}, {t("room.lettersCount", { count: length })})
                </strong>
                : {clue}
              </li>
            ))}
          </ul>
        </Part>
      </>
    );
  }
  if (type === "foldable") {
    return (
      <>
        {steps.length > 0 && (
          <Part title={t("room.foldingSteps")}>
            <ol>
              <Lines lines={steps} />
            </ol>
          </Part>
        )}
        <div className="room-tasks">
          {panels.map((panel, index) => (
            <div key={index} className="room-card is-panel">
              <strong>{panel.frontTitle}</strong>
              <p className="room-muted">{panel.frontPrompt}</p>
              {panel.insideTitle && (
                <span className="room-pill">
                  {t("room.inside")} {panel.insideTitle}
                </span>
              )}
            </div>
          ))}
        </div>
      </>
    );
  }
  if (type === "matching") {
    return <Table head={[t("room.columnA"), t("room.matchingOptions")]} rows={left.map((text, index) => [`${index + 1}. ${text}`, right[index]!])} />;
  }
  if (type === "labeling") {
    return (
      <>
        {worksheet.title && <strong>{worksheet.title}</strong>}
        {worksheet.caption && <p className="room-muted">{worksheet.caption}</p>}
        {wordBank.length > 0 && <Words words={wordBank} />}
        <ol>
          <Lines lines={labels} />
        </ol>
      </>
    );
  }
  if (!observation) return null;
  return (
    <>
      <p className="room-muted">
        <strong>{t("room.objective")}</strong> {observation.objective}
      </p>
      {observation.supplies.length > 0 && (
        <Part title={t("room.equipment")}>
          <ul>
            <Lines lines={observation.supplies} />
          </ul>
        </Part>
      )}
      <Part title={t("room.observationSteps")}>
        <ol>
          <Lines lines={observation.steps} />
        </ol>
      </Part>
      <Table head={observation.columns} rows={Array.from({ length: observation.rows }, () => observation.columns.map(() => ""))} />
      <Part title={t("room.reflectionQuestions")}>
        <ol>
          <Lines lines={observation.questions} />
        </ol>
      </Part>
    </>
  );
}

const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <div className="room-table">
    <table>
      <thead>
        <tr>
          {head.map((title) => (
            <th key={title} scope="col">
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            {row.map((cell, column) => (
              <td key={column}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
