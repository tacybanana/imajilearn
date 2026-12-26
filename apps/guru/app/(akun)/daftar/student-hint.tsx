"use client";

import { useI18n } from "@imajilearn/ui";
import Link from "next/link";

export function StudentHint() {
  const { t } = useI18n();
  return (
    <p className="auth-student-hint">
      {t("auth.studentIntro")} <Link href="/ruang">{t("auth.codeSignIn")}</Link>
    </p>
  );
}
