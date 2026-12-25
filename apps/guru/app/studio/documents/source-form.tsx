"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import { CheckIcon, FileTextIcon, SearchIcon } from "lucide-react";
import { useState } from "react";
import { isPdf, SectionDialog, useScopeText, type Material } from "./sources";

const textLimit = 40_000;

/** One source for a document: a saved material with its pages, or a text the teacher pastes. */
export function useSource(subjects: Schemas["Subject"][], from?: Material) {
  const { t } = useI18n();
  const [manual, setManual] = useState(false);
  const [chosen, setChosen] = useState<{ material: Material; pages: number[] } | undefined>(() => (from && !from.problem ? { material: from, pages: [] } : undefined));
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  return {
    manual,
    setManual,
    chosen,
    setChosen,
    title,
    setTitle,
    text,
    setText,
    from,
    /** What the document is about, for the proposed title. */
    topic: (manual ? title : (chosen?.material.title ?? "")).trim(),
    subject: manual ? "" : (subjects.find(({ id }) => id === chosen?.material.subjectId)?.name ?? ""),
    /** Why nothing can be made yet. */
    missing: (emptyText: string) => (!manual && !chosen ? t("studio.selectSourceFirst") : manual && !text.trim() ? t(emptyText) : ""),
    request: (): Schemas["SourceInput"][] => [manual ? { title, text } : { materialId: chosen!.material.id, pages: chosen!.pages }],
  };
}

type Props = {
  source: ReturnType<typeof useSource>;
  materials: Material[];
  subjects: Schemas["Subject"][];
  busy: boolean;
  onProblem: (problem: string) => void;
  texts: { source: string; filter: string; section: string; noMaterials: string; titleExample?: string; textExample?: string; help?: string };
};

export function SourceForm({ source, materials, subjects, busy, onProblem, texts }: Props) {
  const { t } = useI18n();
  const { manual, chosen, from } = source;
  // A material whose text cannot be used at once needs a choice of pages first.
  const [choosing, setChoosing] = useState<Material | undefined>(() => (from?.problem && isPdf(from) ? from : undefined));
  const choose = (material: Material) => {
    onProblem("");
    if (isPdf(material)) setChoosing(material);
    else if (material.problem) onProblem(t("studio.materialUnreadableManual"));
    else source.setChosen({ material, pages: [] });
  };
  return (
    <>
      <div className="lkpd-source-switch" role="group" aria-label={t(texts.source)}>
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={manual === value}
            disabled={busy}
            onClick={() => {
              source.setManual(value);
              onProblem("");
            }}
          >
            {t(value ? "studio.manualText" : "studio.savedMaterials")}
          </button>
        ))}
      </div>
      {manual ? (
        <>
          <div className="lkpd-field">
            <label htmlFor="source-title">{t("studio.sourceTitleOptional")}</label>
            <input
              id="source-title"
              maxLength={120}
              placeholder={texts.titleExample && t(texts.titleExample)}
              value={source.title}
              onChange={(event) => source.setTitle(event.target.value)}
            />
          </div>
          <div className="lkpd-field">
            <label htmlFor="source-text">{t("studio.sourceMaterialText")}</label>
            <textarea
              id="source-text"
              maxLength={textLimit}
              placeholder={texts.textExample && t(texts.textExample)}
              value={source.text}
              onChange={(event) => {
                source.setText(event.target.value);
                onProblem("");
              }}
            />
            <div className="lkpd-field-meta">
              <span>{texts.help && t(texts.help)}</span>
              <span>
                {source.text.length.toLocaleString("id-ID")} {t("studio.sourceCountLimit")}
              </span>
            </div>
          </div>
        </>
      ) : (
        <MaterialChoice materials={materials} subjects={subjects} texts={texts} chosen={chosen} onChoose={choose} onScope={setChoosing} />
      )}
      {choosing && (
        <SectionDialog
          title={t(texts.section)}
          material={choosing}
          pages={chosen?.material.id === choosing.id ? chosen.pages : []}
          onChoose={(pages) => {
            source.setChosen({ material: choosing, pages });
            onProblem("");
          }}
          onClose={() => setChoosing(undefined)}
        />
      )}
    </>
  );
}

type ChoiceProps = Pick<Props, "materials" | "subjects" | "texts"> & {
  chosen?: { material: Material; pages: number[] };
  onChoose: (material: Material) => void;
  onScope: (material: Material) => void;
};

function MaterialChoice({ materials, subjects, texts, chosen, onChoose, onScope }: ChoiceProps) {
  const { t } = useI18n();
  const scope = useScopeText();
  const [folder, setFolder] = useState("all");
  const [query, setQuery] = useState("");
  const active = materials.filter(({ archived }) => !archived);
  const shown = active.filter(({ title, subjectId }) => (folder === "all" || (subjectId ?? "none") === folder) && title.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <div className="lkpd-source-tools">
        <div className="lkpd-source-filter">
          <select className="input" aria-label={t(texts.filter)} value={folder} onChange={(event) => setFolder(event.target.value)}>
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
            const selected = chosen?.material.id === material.id;
            return (
              <div className="lkpd-source-entry" key={material.id}>
                <label className="lkpd-source-option">
                  <input type="radio" name="source-material" checked={selected} onChange={() => onChoose(material)} />
                  <FileTextIcon size={20} aria-hidden />
                  <span>{material.title}</span>
                  {selected ? <CheckIcon size={18} aria-hidden /> : <span aria-hidden />}
                </label>
                {selected && isPdf(material) && (
                  <button type="button" className="lkpd-source-scope" onClick={() => onScope(material)}>
                    {scope(chosen.pages)} {t("studio.changeSection")}
                  </button>
                )}
              </div>
            );
          })}
          {!shown.length && <p>{t("studio.noMatchingMaterials")}</p>}
        </div>
      ) : (
        <p>{t(texts.noMaterials)}</p>
      )}
    </>
  );
}
