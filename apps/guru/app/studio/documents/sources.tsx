"use client";

import type { Schemas } from "@imajilearn/api-client";
import { Dialog, useI18n, useLoad } from "@imajilearn/ui";
import { useState } from "react";
import { Problem } from "../../classwork/shell";
import { Skeleton } from "../../skeleton";
import { loadMaterial } from "../load";
import { pageText } from "../pages";
import { SectionPicker } from "../section-picker";

import "./documents.css";

export type Material = Schemas["Material"];

export const isPdf = ({ pages }: Material) => pages > 0;

/** Tells which part of a material was chosen. */
export function useScopeText() {
  const { t } = useI18n();
  return (pages: number[] = []) => (pages.length ? `${t("studio.pagePrefix")}${pageText(pages)}` : t("studio.wholeMaterial"));
}

type Props = { title: string; material: Material; pages?: number[]; onChoose: (pages: number[]) => void; onClose: () => void };

/** Asks which pages of a PDF to use. */
export function SectionDialog({ title, material, pages = [], onChoose, onClose }: Props) {
  const { t } = useI18n();
  const { data, error, reload } = useLoad(material.id, () => loadMaterial(material.id));
  const [chosen, setChosen] = useState(pages);
  const [refused, setRefused] = useState(false);
  return (
    <Dialog title={title} className="section-dialog" onClose={onClose}>
      {data ? (
        <>
          <SectionPicker
            material={data}
            pages={chosen}
            onChange={(next) => {
              setChosen(next);
              setRefused(false);
            }}
          />
          {refused && (
            <p className="field-error" role="alert">
              {t(material.problem === "TOO_LONG" ? "studio.sectionTooLong" : "studio.sectionUnreadable")}
            </p>
          )}
          <button
            type="button"
            className="source-section-create"
            onClick={(event) => {
              // The whole file is out of reach when its text cannot be used at once.
              if (!chosen.length && material.problem) return setRefused(true);
              onChoose(chosen);
              event.currentTarget.closest("dialog")?.close();
            }}
          >
            {t("studio.useSection")}
          </button>
        </>
      ) : error ? (
        <Problem error={error} retry={reload} />
      ) : (
        <Skeleton label={t("studio.loadingSource")} />
      )}
    </Dialog>
  );
}
