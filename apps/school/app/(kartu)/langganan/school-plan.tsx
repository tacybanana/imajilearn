"use client";

import { api, call } from "@imajilearn/api-client";
import { PlanPanel, Ready, RequireAccount, useLoad } from "@imajilearn/ui";
import Link from "next/link";

function Panel() {
  const state = useLoad("school-plan", () => call(api.GET("/api/v1/school/plan")));
  return (
    <Ready state={state}>
      {(plan) => (
        <>
          <PlanPanel plan={plan} archive checkout={() => call(api.POST("/api/v1/school/plan/invoices"))} onChange={state.reload} />
          {plan.phase === "active" && <Link href="/beranda">Buka dashboard sekolah</Link>}
        </>
      )}
    </Ready>
  );
}

export function SchoolPlan() {
  return (
    <>
      <h1>Paket Sekolah</h1>
      <RequireAccount>
        <Panel />
      </RequireAccount>
    </>
  );
}
