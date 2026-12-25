"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { useAction, useErrorText, useI18n } from "@imajilearn/ui";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, FileTextIcon, SearchIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isPdf, SectionDialog, useScopeText, type Material } from "../documents/sources";
import { counts, panelCounts, templates, types, wordLength, type Body, type Template, type Type, type Worksheet } from "./worksheet";

const textLimit = 40_000;

type Props = {
  materials: Material[];
  subjects: Schemas["Subject"][];
  used: number;
  limit: number;
  /** The material someone came from. */
  from?: Material;
  onCancel?: () => void;
  onCreated: (worksheet: Worksheet) => void;
};

const nouns: Record<Exclude<Type, "foldable">, { noun: string; label: string }> = {
  crossword: { noun: "studio.words", label: "studio.wordCountRange" },
  matching: { noun: "studio.pairs", label: "studio.pairCountRange" },
  labeling: { noun: "studio.labelItems", label: "studio.labelCountRange" },
  observation: { noun: "studio.prompts", label: "studio.promptCountRange" },
};

export function WorksheetConfig({ materials, subjects, used, limit, from, onCancel, onCreated }: Props) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const scope = useScopeText();
  const { run, busy, error } = useAction();
  // The same number goes out again after a failed request, so a retry never makes a second worksheet.
  const [id] = useState(() => crypto.randomUUID());
  const [type, setType] = useState<Type>("crossword");
  const [template, setTemplate] = useState<Template>("flap3");
  const [count, setCount] = useState(String(counts.crossword.usual));
  const [cover, setCover] = useState(false);
  const [diagram, setDiagram] = useState(true);
  const [manual, setManual] = useState(false);
  const [source, setSource] = useState<{ material: Material; pages: number[] } | undefined>(() => (from && !from.problem ? { material: from, pages: [] } : undefined));
  const [choosing, setChoosing] = useState<Material | undefined>(() => (from?.problem && isPdf(from) ? from : undefined));
  const [folder, setFolder] = useState("all");
  const [query, setQuery] = useState("");
  const [sourceTitle, setSourceTitle] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [title, setTitle] = useState("");
  const [grade, setGrade] = useState(4);
  const [typedSubject, setSubject] = useState<string>();
  const [difficulty, setDifficulty] = useState("mixed");
  const [chosenBank, setBank] = useState<boolean>();
  const [problem, setProblem] = useState("");
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (problem) alert.current?.focus();
  }, [problem]);

  const foldable = type === "foldable";
  const range = foldable ? panelCounts[template] : counts[type];
  const full = used >= limit;
  // The youngest get the word bank unless the teacher decides otherwise.
  const bank = chosenBank ?? grade <= 3;
  const subject = typedSubject ?? (manual ? "" : (subjects.find(({ id }) => id === source?.material.subjectId)?.name ?? ""));
  const topic = (manual ? sourceTitle : source?.material.title)?.trim() || subject.trim();
  const name = t(`studio.worksheetTypes.${type}`);

  const chooseType = (next: Type) => {
    setType(next);
    setCount(String(next === "foldable" ? panelCounts[template].usual : counts[next].usual));
    setProblem("");
  };
  const chooseTemplate = (next: Template) => {
    setTemplate(next);
    setCount(String(panelCounts[next].usual));
    setProblem("");
  };
  const chooseMaterial = (material: Material) => {
    setProblem("");
    if (isPdf(material)) setChoosing(material);
    else if (material.problem) setProblem(t("studio.materialUnreadableManual"));
    else setSource({ material, pages: [] });
  };

  const missing = () => {
    if (!manual && !source) return t("studio.selectSourceFirst");
    if (manual && !sourceText.trim()) return t("studio.enterWorksheetSource");
    const n = Number(count);
    if (Number.isInteger(n) && n >= range.min && n <= range.max) return "";
    const { min, max } = range;
    return type === "foldable"
      ? t("studio.invalidPanelCount", { type: t(`studio.foldables.${template}`), min, max })
      : t("studio.invalidWorksheetItemCount", { items: t(nouns[type].noun), type: name, min, max });
  };
  const create = () => {
    const wrong = missing();
    setProblem(wrong);
    if (wrong) return;
    void run(async () => {
      const body: Body = {
        type,
        difficulty: difficulty as Body["difficulty"],
        count: Number(count),
        template: foldable ? template : "",
        illustrated: foldable ? cover : type === "labeling" && diagram,
        wordBank: (type === "crossword" || type === "labeling") && bank,
        instruction: "",
        notes: "",
        picture: "",
      };
      const sources = [manual ? { title: sourceTitle, text: sourceText } : { materialId: source!.material.id, pages: source!.pages }];
      const made = await call(api.POST("/api/v1/worksheets", { body: { id, title, subject, grade, sources, body } }));
      onCreated(await call(api.POST("/api/v1/worksheets/{id}/generation", { params: { path: { id } }, body: { version: made.version } })));
    });
  };

  const active = materials.filter(({ archived }) => !archived);
  const shown = active.filter(({ title, subjectId }) => (folder === "all" || (subjectId ?? "none") === folder) && title.toLowerCase().includes(query.trim().toLowerCase()));
  const [shortest, longest] = wordLength(grade);
  const check = (label: string, checked: boolean, onChange: (checked: boolean) => void) => (
    <label className="lkpd-checkbox-row">
      <input type="checkbox" checked={checked} disabled={busy} onChange={(event) => onChange(event.target.checked)} />
      <span>{t(label)}</span>
    </label>
  );
  return (
    <div className="lkpd-config-shell">
      <div className="lkpd-config-topbar">
        {onCancel ? (
          <button type="button" className="text-button" disabled={busy} onClick={onCancel}>
            <ArrowLeftIcon size={18} aria-hidden />
            {t("studio.allWorksheets")}
          </button>
        ) : (
          <span />
        )}
        <span className={`lkpd-quota-pill${full ? " is-full" : ""}`}>
          {t("studio.quota")} {used} / {limit}
        </span>
      </div>
      <form
        className="lkpd-config-grid"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <section className="lkpd-config-section" aria-labelledby="lkpd-type-heading">
          <h2 id="lkpd-type-heading">{t("studio.worksheetTypeSourceStep")}</h2>
          <div className="lkpd-field">
            <span id="lkpd-type-label" className="lkpd-field-label">
              {t("studio.worksheetType")}
            </span>
            <div className="lkpd-type-grid" role="group" aria-labelledby="lkpd-type-label">
              {types.map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={busy}
                  aria-pressed={type === value}
                  className={`lkpd-type-card${type === value ? " is-selected" : ""}`}
                  onClick={() => chooseType(value)}
                >
                  <span>{t(`studio.worksheetTypes.${value}`)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="lkpd-source-switch" role="group" aria-label={t("studio.worksheetSource")}>
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={manual === value}
                disabled={busy}
                onClick={() => {
                  setManual(value);
                  setProblem("");
                }}
              >
                {t(value ? "studio.manualText" : "studio.savedMaterials")}
              </button>
            ))}
          </div>
          {manual ? (
            <>
              <div className="lkpd-field">
                <label htmlFor="lkpd-source-title">{t("studio.sourceTitleOptional")}</label>
                <input
                  id="lkpd-source-title"
                  maxLength={120}
                  placeholder={t("studio.sourceTitleExample")}
                  value={sourceTitle}
                  onChange={(event) => setSourceTitle(event.target.value)}
                />
              </div>
              <div className="lkpd-field">
                <label htmlFor="lkpd-source-text">{t("studio.sourceMaterialText")}</label>
                <textarea
                  id="lkpd-source-text"
                  maxLength={textLimit}
                  placeholder={t("studio.worksheetSourcePlaceholder")}
                  value={sourceText}
                  onChange={(event) => {
                    setSourceText(event.target.value);
                    setProblem("");
                  }}
                />
                <div className="lkpd-field-meta">
                  <span>{t("studio.worksheetSourceHelp")}</span>
                  <span>
                    {sourceText.length.toLocaleString("id-ID")} {t("studio.sourceCountLimit")}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="lkpd-source-tools">
                <div className="lkpd-source-filter">
                  <select className="input" aria-label={t("studio.filterWorksheetMaterialSubject")} value={folder} onChange={(event) => setFolder(event.target.value)}>
                    <option value="all">{t("studio.allSubjects")}</option>
                    <option value="none">{t("studio.noSubject")}</option>
                    {subjects.map(({ id, name }) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="lkpd-search-field">
                  <SearchIcon size={18} aria-hidden />
                  <input
                    type="search"
                    aria-label={t("studio.searchMaterials")}
                    placeholder={t("studio.searchMaterials")}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
              </div>
              {active.length ? (
                <div className="lkpd-source-list" role="radiogroup" aria-label={t("studio.selectOneMaterial")}>
                  {shown.map((material) => {
                    const selected = source?.material.id === material.id;
                    return (
                      <div className="lkpd-source-entry" key={material.id}>
                        <label className="lkpd-source-option">
                          <input type="radio" name="lkpd-material" checked={selected} onChange={() => chooseMaterial(material)} />
                          <FileTextIcon size={20} aria-hidden />
                          <span>{material.title}</span>
                          {selected ? <CheckIcon size={18} aria-hidden /> : <span aria-hidden />}
                        </label>
                        {selected && isPdf(material) && (
                          <button type="button" className="lkpd-source-scope" onClick={() => setChoosing(material)}>
                            {scope(source.pages)} {t("studio.changeSection")}
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {!shown.length && <p>{t("studio.noMatchingMaterials")}</p>}
                </div>
              ) : (
                <p>{t("studio.noMaterialsPasteText")}</p>
              )}
            </>
          )}
        </section>
        <section className="lkpd-config-section lkpd-config-options" aria-labelledby="lkpd-options-heading">
          <h2 id="lkpd-options-heading">{t("studio.worksheetSettingsStep")}</h2>
          <div className="lkpd-field">
            <label htmlFor="lkpd-title">{t("studio.worksheetTitleOptional")}</label>
            <input id="lkpd-title" maxLength={120} placeholder={topic ? `${name} · ${topic}` : name} value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div className="lkpd-field-pair">
            <div className="lkpd-field">
              <label htmlFor="lkpd-grade">{t("studio.grade")}</label>
              <select id="lkpd-grade" className="input" value={grade} onChange={(event) => setGrade(Number(event.target.value))}>
                {[1, 2, 3, 4, 5, 6].map((count) => (
                  <option key={count} value={count}>
                    {t("studio.gradeNumber", { count })}
                  </option>
                ))}
              </select>
            </div>
            <div className="lkpd-field">
              <label htmlFor="lkpd-subject">{t("studio.subject")}</label>
              <input id="lkpd-subject" maxLength={100} placeholder={t("studio.subjectExample")} value={subject} onChange={(event) => setSubject(event.target.value)} />
            </div>
          </div>
          {foldable && (
            <div className="lkpd-field">
              <span id="lkpd-foldable-template-label" className="lkpd-field-label">
                {t("studio.foldableTemplate")}
              </span>
              <div className="lkpd-template-grid" role="group" aria-labelledby="lkpd-foldable-template-label">
                {templates.map((value) => (
                  <button
                    key={value}
                    type="button"
                    disabled={busy}
                    aria-pressed={template === value}
                    className={`lkpd-template-card${template === value ? " is-selected" : ""}`}
                    onClick={() => chooseTemplate(value)}
                  >
                    <span className="lkpd-template-card-head">
                      <strong>{t(`studio.foldables.${value}`)}</strong>
                      <span className="lkpd-template-count">
                        {rangeText(panelCounts[value])} {t("studio.panelCountSuffix")}
                      </span>
                    </span>
                    <span className="lkpd-template-desc">{t(`studio.foldableHelp.${value}`)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="lkpd-field-pair">
            <div className="lkpd-field">
              <label htmlFor="lkpd-difficulty">{t("studio.difficulty")}</label>
              <select id="lkpd-difficulty" className="input" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
                {["easy", "medium", "hard", "mixed"].map((value) => (
                  <option key={value} value={value}>
                    {t(`studio.difficulties.${value}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="lkpd-field">
              <label htmlFor="lkpd-count">
                {type === "foldable"
                  ? `${t("studio.panelCountStart")}${range.min === range.max ? t("studio.fixedCount", { count: range.min }) : rangeText(range)})`
                  : t(nouns[type].label, range)}
              </label>
              {!foldable ? (
                <input id="lkpd-count" type="number" min={range.min} max={range.max} value={count} onChange={(event) => setCount(event.target.value)} />
              ) : range.min === range.max ? (
                <input id="lkpd-count" readOnly className="lkpd-readonly-input" value={`${range.min} ${t("studio.panelCountSuffix")}`} />
              ) : (
                <select id="lkpd-count" className="input" value={count} disabled={busy} onChange={(event) => setCount(event.target.value)}>
                  {Array.from({ length: range.max - range.min + 1 }, (_, i) => range.min + i).map((value) => (
                    <option key={value} value={value}>
                      {value} {t("studio.panelCountSuffix")}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          {type === "crossword" && (
            <p className="lkpd-field-meta">
              {t("studio.wordLengthForGrade")} {grade}: {shortest}–{longest} {t("studio.letterCountSuffix")}
            </p>
          )}
          {type === "matching" && <p className="lkpd-field-meta">{t("studio.worksheetMatchingHelp")}</p>}
          {type === "observation" && <p className="lkpd-field-meta">{t("studio.worksheetObservationHelp")}</p>}
          {type === "crossword" && check("studio.includeWordBank", bank, setBank)}
          {type === "labeling" && check("studio.includeLabelBank", bank, setBank)}
          {foldable && check("studio.includeWorksheetCover", cover, setCover)}
          {type === "labeling" && check("studio.includeWorksheetDiagram", diagram, setDiagram)}
          {(problem || error) && (
            <p ref={alert} role="alert" tabIndex={-1} className="field-error">
              {problem || errorText(error!)}
            </p>
          )}
          <button className="btn btn-primary" disabled={busy || full}>
            {busy ? t("studio.preparingWorksheet") : t("studio.createWorksheetType", { type: name })}
            <ArrowRightIcon size={18} aria-hidden />
          </button>
        </section>
      </form>
      {choosing && (
        <SectionDialog
          title={t("studio.worksheetSection")}
          material={choosing}
          pages={source?.material.id === choosing.id ? source.pages : []}
          onChoose={(pages) => {
            setSource({ material: choosing, pages });
            setProblem("");
          }}
          onClose={() => setChoosing(undefined)}
        />
      )}
    </div>
  );
}

const rangeText = ({ min, max }: { min: number; max: number }) => (min === max ? String(min) : `${min}–${max}`);
