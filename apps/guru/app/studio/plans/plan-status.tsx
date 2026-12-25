"use client";

import { useI18n } from "@imajilearn/ui";
import { isGenerating, type DocumentInfo } from "../documents/use-document";

export function PlanStatus({ plan }: { plan: DocumentInfo }) {
  const { t } = useI18n();
  const status = isGenerating(plan) ? "generating" : plan.status;
  return <span className={`lkpd-status-badge is-${status}`}>{t(`studio.planStatuses.${status}`)}</span>;
}
