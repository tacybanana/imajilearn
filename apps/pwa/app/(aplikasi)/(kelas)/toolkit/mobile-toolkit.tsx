"use client";

import { Toolkit } from "@guru/(ruang)/toolkit/toolkit";
import { useI18n } from "@imajilearn/ui";
import type { ReactNode } from "react";
import { PageTitle } from "../../shell";

function Frame({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <>
      <PageTitle title={t("pwa.toolkit")} />
      <div className="class-page">{children}</div>
    </>
  );
}

export const MobileToolkit = () => <Toolkit Frame={Frame} />;
