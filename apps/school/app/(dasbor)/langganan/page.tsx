"use client";

import { api, call } from "@imajilearn/api-client";
import { PageHeader, PlanPanel, Ready, useLoad } from "@imajilearn/ui";
import { useSchool } from "../school-frame";

export default function PlanPage() {
  const { reload } = useSchool();
  const state = useLoad("school-plan", () => call(api.GET("/api/v1/school/plan")));
  return (
    <>
      <PageHeader title="Langganan" />
      <Ready state={state}>
        {(plan) => (
          <PlanPanel
            title="Paket Sekolah"
            plan={plan}
            archive
            checkout={() => call(api.POST("/api/v1/school/plan/invoices"))}
            onChange={() => {
              state.reload();
              reload();
            }}
          />
        )}
      </Ready>
    </>
  );
}
