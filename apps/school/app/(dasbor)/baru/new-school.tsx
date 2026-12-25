"use client";

import { api, call } from "@imajilearn/api-client";
import { Form } from "@imajilearn/ui";
import { DataConsent } from "@imajilearn/ui/school";
import { FilePlusIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { ProfileFields, readProfile } from "../profile-fields";

export function NewSchool() {
  const router = useRouter();
  return (
    <div className="narrow">
      <Form
        className="card form"
        onSubmit={async (data) => {
          await call(api.POST("/api/v1/schools", { body: { ...readProfile(data), consentVersion: "2.0" } }));
          router.replace("/langganan");
        }}
      >
        {({ busy, field }) => (
          <>
            <ProfileFields field={field} />
            <DataConsent founder />
            <button className="btn btn-primary" disabled={busy}>
              <FilePlusIcon size={18} aria-hidden /> {busy ? "Membuat…" : "Buat sekolah"}
            </button>
          </>
        )}
      </Form>
    </div>
  );
}
