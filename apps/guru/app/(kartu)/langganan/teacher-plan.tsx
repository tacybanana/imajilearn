"use client";

import { api, call } from "@imajilearn/api-client";
import { PlanPanel, Ready, RequireAccount, useLoad } from "@imajilearn/ui";
import Link from "next/link";

export function TeacherPlan() {
  return (
    <RequireAccount>
      <Plan />
    </RequireAccount>
  );
}

function Plan() {
  const state = useLoad("plan", () => call(api.GET("/api/v1/plan")));
  return (
    <>
      <h1>Paket Guru</h1>
      <Ready state={state}>
        {({ personal, school }) => (
          <>
            {school && <p>{school.phase === "active" ? `Akses Guru dari ${school.name}.` : `Paket ${school.name} sedang tidak aktif.`}</p>}
            <PlanPanel plan={personal} checkout={() => call(api.POST("/api/v1/plan/invoices"))} onChange={state.reload} />
            {(personal.phase === "active" || school?.phase === "active") && <Link href="/beranda">Buka Studio Guru</Link>}
          </>
        )}
      </Ready>
    </>
  );
}
