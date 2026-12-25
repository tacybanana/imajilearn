"use client";

import { api, call } from "@imajilearn/api-client";
import { Notice, PageHeader, PlanPanel, Ready, useLoad } from "@imajilearn/ui";

export default function PlanPage() {
  const state = useLoad("plan", () => call(api.GET("/api/v1/plan")));
  return (
    <>
      <PageHeader title="Langganan" />
      <Ready state={state}>
        {(plan) => (
          <div className="stack">
            {plan.school && (
              <Notice tone={plan.school.phase === "active" ? "success" : "warning"}>
                {plan.school.phase === "active" ? `Akses Guru ditanggung ${plan.school.name}.` : `Paket ${plan.school.name} sedang tidak aktif.`}
              </Notice>
            )}
            <PlanPanel title="Paket Guru mandiri" plan={plan.personal} checkout={() => call(api.POST("/api/v1/plan/invoices"))} onChange={state.reload} />
          </div>
        )}
      </Ready>
    </>
  );
}
