"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";

type Grade = Schemas["StudentGrade"];

/** The generated sentence in the language of the screen. The API writes it in Indonesian, for print and Excel. */
export function useSuggestion() {
  const { t } = useI18n();
  return ({ strongest, weakest }: Grade) => {
    if (strongest && weakest) return t("achievement.masteryAndGuidance", { best: strongest, worst: weakest });
    if (strongest) return t("achievement.mastery", { objective: strongest });
    return weakest ? t("achievement.guidance", { objective: weakest }) : "";
  };
}

/** What the teacher wrote, or the generated sentence as long as nobody wrote one. */
export function useAchievement() {
  const suggest = useSuggestion();
  return (grade: Grade) => (grade.descriptionVersion > 0 ? grade.description : suggest(grade));
}
