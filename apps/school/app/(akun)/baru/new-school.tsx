"use client";

import { api, call } from "@imajilearn/api-client";
import { Form, RequireAccount } from "@imajilearn/ui";
import { ConsentCheck, DataPolicy } from "@imajilearn/ui/school";
import { useRouter } from "next/navigation";
import { ProfileFields, readProfile } from "../../profile-fields";

export function NewSchool() {
  const router = useRouter();
  return (
    <RequireAccount>
      <h1>Daftarkan sekolah</h1>
      <Form
        onSubmit={async (data) => {
          await call(api.POST("/api/v1/schools", { body: { ...readProfile(data), consentVersion: "2.0" } }));
          router.replace("/langganan");
        }}
      >
        {({ busy, field }) => (
          <>
            <ProfileFields field={field} />
            <DataPolicy />
            <ConsentCheck />
            <button className="btn btn-primary btn-block" disabled={busy}>
              Daftarkan sekolah
            </button>
          </>
        )}
      </Form>
    </RequireAccount>
  );
}
