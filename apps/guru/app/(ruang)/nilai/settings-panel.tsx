"use client";

import type { Schemas } from "@imajilearn/api-client";
import { Form, SelectField, TextField, useI18n } from "@imajilearn/ui";
import { ChevronDownIcon, SaveIcon } from "lucide-react";
import { useState } from "react";
import { kinds, totalWeight, type SettingsDraft } from "../../classwork/cells";

type Props = { draft: SettingsDraft; active: Schemas["Settings"]; untouched: boolean; onChange: (draft: SettingsDraft) => void; onSave: () => Promise<void> };

export function SettingsPanel({ draft, active, untouched, onChange, onSave }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const total = totalWeight(draft);
  return (
    <section className="fold" aria-label={t("class.weightsAndKktpSettings")}>
      <button type="button" className="fold-trigger" aria-expanded={open} aria-controls="grade-settings" onClick={() => setOpen(!open)}>
        <span className="fold-title">
          <strong>{t("class.weightsAndKktpSettings913")}</strong>
          <span className="fold-summary">
            {[`KKTP ${active.kktp}`, ...kinds.filter((kind) => active.weights[kind] > 0).map((kind) => `${t(`kind.${kind}`)} ${active.weights[kind]}%`)].join(" · ")}
          </span>
          {untouched && <span className="pill is-empty">{t("class.defaultSettings")}</span>}
        </span>
        <ChevronDownIcon size={20} className={open ? "chevron is-open" : "chevron"} aria-hidden />
      </button>
      {open && (
        <div id="grade-settings" className="fold-body">
          <Form className="" onSubmit={onSave}>
            {({ busy, field }) => (
              <>
                <div className="settings-grid">
                  <TextField
                    label={t("class.kktp1100")}
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={draft.kktp}
                    onChange={(event) => onChange({ ...draft, kktp: event.target.value })}
                    error={field("kktp")}
                  />
                  <TextField
                    label={t("class.enrichmentThresholdOptional")}
                    type="number"
                    min={1}
                    max={100}
                    placeholder={t("class.leaveBlankToDisable")}
                    value={draft.enrichmentMin}
                    onChange={(event) => onChange({ ...draft, enrichmentMin: event.target.value })}
                    error={field("enrichmentMin")}
                  />
                  <SelectField
                    label={t("class.remedialScoreCap")}
                    value={draft.remedialCapped ? "KKTP" : "NONE"}
                    onChange={(event) => onChange({ ...draft, remedialCapped: event.target.value === "KKTP" })}
                  >
                    <option value="KKTP">{t("class.capAtKktp")}</option>
                    <option value="NONE">{t("class.noCapMax100")}</option>
                  </SelectField>
                </div>
                <div className="weights">
                  {kinds.map((kind) => (
                    <TextField
                      key={kind}
                      label={`${t(`kind.${kind}`)} (%)`}
                      type="number"
                      min={0}
                      max={100}
                      required
                      value={draft.weights[kind]}
                      onChange={(event) => onChange({ ...draft, weights: { ...draft.weights, [kind]: event.target.value } })}
                    />
                  ))}
                </div>
                {kinds.some((kind) => Number(draft.weights[kind]) === 0) && <p className="info-note">{t("class.assessmentsWithA0WeightAreDiagnosticOnlyAndDoNotAffec")}</p>}
                {draft.enrichmentMin && Number(draft.enrichmentMin) <= Number(draft.kktp) && <p className="info-note">{t("class.enrichmentDisabled")}</p>}
                <div className="settings-footer">
                  <span className={total === 100 ? "total is-right" : "total is-wrong"}>
                    {t("class.totalWeight", { percent: total })} {total !== 100 && t("class.mustEqual100")}
                  </span>
                  <button className="btn btn-primary" disabled={busy || total !== 100}>
                    <SaveIcon size={16} aria-hidden />
                    {t(busy ? "class.saving" : "class.saveSettings")}
                  </button>
                </div>
              </>
            )}
          </Form>
        </div>
      )}
    </section>
  );
}
