"use client";

import { api, call } from "@imajilearn/api-client";
import { Confirm, useErrorText, useI18n } from "@imajilearn/ui";
import { ArrowLeftIcon, CopyIcon, EyeIcon, EyeOffIcon, LoaderCircleIcon, PrinterIcon, RefreshCwIcon, SaveIcon, SquareIcon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Mascot } from "../../mascot";
import { ShareLink } from "../../classwork/share-link";
import { SubmitToSchool } from "../../classwork/submit-to-school";
import { useNotify } from "../../notify";
import { Projector } from "../../projector";
import type { useDocument } from "../documents/use-document";
import { ActivitySheet } from "./activity-sheets";
import { CrosswordSheet } from "./crossword-sheet";
import { WorksheetEditor } from "./editors";
import { fitsTemplate } from "./foldable-layout";
import { FoldableSheet } from "./foldable-sheet";
import type { PrintMode } from "./sheet";
import { StatusBadge } from "./worksheet-library";
import { isTemplate, isWritten, problemsOf, type Body, type Grid, type Section, type Worksheet } from "./worksheet";

type Props = {
  editor: ReturnType<typeof useDocument<Worksheet>>;
  onBack: () => void;
  onDuplicate: () => Promise<void>;
  onDelete: () => void;
};

const noGrid: Grid = { width: 0, height: 0, words: [], leftovers: [] };

/** The server lays the words. While a teacher types, it is asked for a new puzzle without saving anything. */
function useGrid(crossword: Section<"crossword"> | undefined, saved: boolean) {
  const [laid, setLaid] = useState<Grid>();
  const words = JSON.stringify(crossword?.entries.map(({ id, answer }) => ({ id, answer, clue: "", evidence: "" })) ?? []);
  useEffect(() => {
    if (saved) return;
    let current = true;
    const timer = setTimeout(() => {
      call(api.POST("/api/v1/worksheets/crossword", { body: { entries: JSON.parse(words) } })).then(
        (grid) => current && setLaid(grid),
        // The last puzzle stays on screen, and saving reports what is wrong.
        () => {},
      );
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [words, saved]);
  return (saved ? undefined : laid) ?? crossword?.grid ?? noGrid;
}

export function WorksheetViewer({ editor, onBack, onDuplicate, onDelete }: Props) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const notify = useNotify();
  const { document: worksheet, saved, saving, generating, error, problem } = editor;
  const { body, title, subject } = worksheet;
  const { type, template } = body;
  const [asking, setAsking] = useState<"back" | "regenerate" | "duplicate">();
  const [refused, setRefused] = useState("");
  const written = isWritten(body);
  const grid = useGrid(body.crossword, saved);
  const problems = problemsOf(body);
  const name = t(`studio.worksheetTypes.${type}`);
  const shape = isTemplate(template) ? t(`studio.foldables.${template}`) : name;
  const foldable = type === "foldable";

  const wasGenerating = useRef(generating);
  const failed = worksheet.problem !== null;
  useEffect(() => {
    if (wasGenerating.current && !generating && worksheet.status === "ready" && !failed) notify(t("studio.worksheetReady", { type: name }));
    wasGenerating.current = generating;
  }, [generating, worksheet.status, failed, notify, t, name]);

  const edit = (patch: Partial<Worksheet>) => {
    setRefused("");
    editor.edit({ ...worksheet, ...patch });
  };
  const change = (patch: Partial<Body>) => edit({ body: { ...body, ...patch } });
  const save = async () => {
    const first = Object.values(problems).find(Boolean);
    const wrong = !title.trim() ? t("studio.worksheetTitleRequired") : first ? t(first.key, first.values) : "";
    setRefused(wrong);
    if (!wrong && (await editor.flush())) notify(t("studio.worksheetSaved"));
  };
  const actions = { back: onBack, regenerate: editor.generate, duplicate: onDuplicate };
  const ask = (action: keyof typeof actions, first: boolean) => (first ? setAsking(action) : void actions[action]());

  return (
    <div className="lkpd-viewer">
      <div className="submit-school-row">
        {written && <SubmitToSchool key={worksheet.id} kind="LKPD" id={worksheet.id} title={worksheet.title} disabled={!saved || saving || generating} />}
      </div>
      <div className="lkpd-viewer-toolbar lkpd-no-print">
        <div className="lkpd-viewer-toolbar-group">
          <button type="button" className="text-button" disabled={generating} onClick={() => ask("back", !saved)}>
            <ArrowLeftIcon size={18} aria-hidden />
            {t("studio.allWorksheets")}
          </button>
          <StatusBadge worksheet={worksheet} />
          <span role="status" className={`lkpd-save-badge${saved ? "" : " is-dirty"}`}>
            {t(saving ? "studio.saving" : saved ? "studio.saved" : "studio.unsavedChanges")}
          </span>
        </div>
        <div className="lkpd-viewer-toolbar-group">
          <button type="button" className="btn btn-primary" disabled={saved || saving || generating} onClick={save}>
            <SaveIcon size={18} aria-hidden />
            {t("studio.save")}
          </button>
          <button type="button" className="btn" disabled={generating || saving} onClick={() => ask("regenerate", written)}>
            <RefreshCwIcon size={17} aria-hidden />
            {written ? t("studio.regenerate") : t("studio.generateWorksheetContent", { type: name })}
          </button>
          <button type="button" className="btn" disabled={generating || saving} onClick={() => ask("duplicate", !saved)}>
            <CopyIcon size={17} aria-hidden />
            {t("studio.duplicate")}
          </button>
          <button type="button" className="btn btn-danger" disabled={generating || saving} onClick={onDelete}>
            <Trash2Icon size={17} aria-hidden />
            {t("studio.delete")}
          </button>
          {written && !generating && <ShareLink source="LKPD" id={worksheet.id} />}
          {written && <PrintButtons foldable={foldable} disabled={generating} />}
        </div>
      </div>

      {generating && (
        <div className="lkpd-generation-banner lkpd-no-print" role="status">
          <span className="lkpd-generation-status">
            <LoaderCircleIcon size={20} className="lkpd-spin" aria-hidden />
            {worksheet.waiting
              ? t("studio.waitingForAi")
              : foldable
                ? t("studio.generatingFoldable", { type: shape })
                : type === "crossword"
                  ? t("studio.generatingCrossword")
                  : t("studio.generatingActivity", { type: name })}
          </span>
          <button type="button" className="btn" onClick={editor.stop}>
            <SquareIcon size={15} aria-hidden />
            {t("studio.stop")}
          </button>
        </div>
      )}

      {(refused || error || problem) && (
        <div className="lkpd-alert-banner lkpd-no-print" role="alert">
          <span>{refused || errorText((error ?? problem)!)}</span>
          {error?.code === "VERSION_CONFLICT" && (
            <button type="button" className="btn" onClick={editor.reload}>
              <RefreshCwIcon size={16} aria-hidden />
              {t("studio.reloadWorksheet")}
            </button>
          )}
        </div>
      )}

      {written ? (
        <div className="lkpd-workspace-grid">
          <aside className="lkpd-editor-panel lkpd-no-print" aria-label={t("studio.worksheetEditorLabel", { type: name })}>
            <h2>{t("studio.editWorksheet")}</h2>
            <fieldset disabled={generating || saving}>
              <div className="lkpd-field">
                <label htmlFor="lkpd-edit-title">{t("studio.worksheetTitle")}</label>
                <input id="lkpd-edit-title" maxLength={120} value={title} onChange={(event) => edit({ title: event.target.value })} />
              </div>
              <div className="lkpd-field">
                <label htmlFor="lkpd-edit-subject">{t("studio.subject")}</label>
                <input id="lkpd-edit-subject" maxLength={100} value={subject} onChange={(event) => edit({ subject: event.target.value })} />
              </div>
              <WorksheetEditor body={body} problems={problems} onChange={change} grid={grid} grade={worksheet.grade} />
            </fieldset>
          </aside>
          <Preview worksheet={worksheet} grid={grid} />
        </div>
      ) : (
        !generating && <Unwritten worksheet={worksheet} name={name} shape={shape} onGenerate={editor.generate} />
      )}

      {asking && (
        <Confirm
          art={<Mascot kind="eraser" mood="think" />}
          title={t(`studio.worksheetQuestions.${asking}`)}
          body={
            <p>
              {asking === "back"
                ? t("studio.worksheetBackUnsaved")
                : asking === "duplicate"
                  ? t("studio.duplicateWorksheetExplanation")
                  : t(saved ? "studio.worksheetRegenerateWarning" : "studio.worksheetRegenerateUnsavedWarning", {
                      type: foldable ? t("studio.worksheetFoldableType", { type: shape }) : name,
                    })}
            </p>
          }
          action={t(asking === "back" ? "studio.discardChanges" : asking === "duplicate" ? "studio.duplicateAnyway" : "studio.regenerate")}
          onClose={() => setAsking(undefined)}
          onConfirm={async () => {
            await actions[asking]();
          }}
        />
      )}
    </div>
  );
}

const printEvent = "worksheet-print";

function PrintButtons({ foldable, disabled }: { foldable: boolean; disabled: boolean }) {
  const { t } = useI18n();
  const names: [PrintMode, string][] = [
    ["student", "studio.printStudentSheet"],
    ["key", foldable ? "studio.printOnlyTeacherGuide" : "studio.printOnlyAnswerKey"],
    ["all", foldable ? "studio.printStudentAndGuide" : "studio.printStudentAndKey"],
  ];
  return names.map(([mode, label]) => (
    <button key={mode} type="button" className="btn" disabled={disabled} onClick={() => window.dispatchEvent(new CustomEvent<PrintMode>(printEvent, { detail: mode }))}>
      <PrinterIcon size={17} aria-hidden />
      {t(label)}
    </button>
  ));
}

function Preview({ worksheet, grid }: { worksheet: Worksheet; grid: Grid }) {
  const { t } = useI18n();
  const { type, template, foldable } = worksheet.body;
  const [print, setPrint] = useState<PrintMode>("all");
  const [keyShown, setKeyShown] = useState(true);
  const [projected, setProjected] = useState<"student" | "key">();
  const onActive = useCallback((active: boolean) => setProjected(active ? "student" : undefined), []);
  useEffect(() => {
    const start = (event: Event) => {
      flushSync(() => setPrint((event as CustomEvent<PrintMode>).detail));
      window.print();
    };
    const done = () => setPrint("all");
    window.addEventListener(printEvent, start);
    window.addEventListener("afterprint", done);
    return () => {
      window.removeEventListener(printEvent, start);
      window.removeEventListener("afterprint", done);
    };
  }, []);
  const view = { worksheet, print, projected, keyShown, onToggleKey: () => setKeyShown(!keyShown) };
  const key = projected === "key";
  if (foldable && !(isTemplate(template) && fitsTemplate(template, foldable.panels.length))) return null;
  return (
    <div className="lkpd-preview-column">
      <Projector
        onActive={onActive}
        toolbar={
          projected && (
            <button type="button" className="btn" aria-pressed={key} onClick={() => setProjected(key ? "student" : "key")}>
              {key ? <EyeOffIcon size={18} aria-hidden /> : <EyeIcon size={18} aria-hidden />}
              {t(key ? "studio.showStudentSheet" : type === "foldable" ? "studio.showGuideAndKey" : "studio.showAnswerKey")}
            </button>
          )
        }
      >
        {type === "crossword" ? <CrosswordSheet {...view} grid={grid} /> : type === "foldable" ? <FoldableSheet {...view} /> : <ActivitySheet {...view} />}
      </Projector>
    </div>
  );
}

function Unwritten({ worksheet, name, shape, onGenerate }: { worksheet: Worksheet; name: string; shape: string; onGenerate: () => void }) {
  const { t } = useI18n();
  const failed = worksheet.status === "failed";
  const { type } = worksheet.body;
  const explanation = failed
    ? type === "foldable"
      ? t("studio.retryFoldableExplanation")
      : type === "crossword"
        ? t("studio.retryCrosswordExplanation")
        : t("studio.retryActivityExplanation", { type: name })
    : type === "crossword"
      ? t("studio.generateCrosswordExplanation")
      : t("studio.generateWorksheetExplanation", { type: shape });
  return (
    <div className="lkpd-empty-doc lkpd-no-print">
      <Mascot kind={failed ? "correction" : "pen"} mood={failed ? "think" : "happy"} />
      <div>
        <h2>{failed ? t("studio.worksheetContentFailed", { type: name }) : t("studio.worksheetReadyToGenerate")}</h2>
        <p>{explanation}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={onGenerate}>
        <RefreshCwIcon size={18} aria-hidden />
        {failed ? t("studio.retryGeneration") : t("studio.generateWorksheetContent", { type: name })}
      </button>
    </div>
  );
}
