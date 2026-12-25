"use client";

import { Notice } from "@imajilearn/ui";
import { GoogleLink, PasswordForm, ProfileForm } from "@imajilearn/ui/auth";
import { KeyIcon, UserCircleIcon } from "@phosphor-icons/react";
import { useState } from "react";

export function Account() {
  const [saved, setSaved] = useState<string>();
  return (
    <div className="stack narrow" onInput={() => setSaved(undefined)}>
      {saved && <Notice tone="success">{saved}</Notice>}
      <section className="card form">
        <h2 className="heading">
          <UserCircleIcon size={18} aria-hidden /> Profil
        </h2>
        <ProfileForm onSaved={setSaved} />
      </section>
      <section className="card form">
        <h2 className="heading">
          <KeyIcon size={18} aria-hidden /> Kata sandi
        </h2>
        <PasswordForm onSaved={setSaved} />
      </section>
      <div className="card">
        <GoogleLink surface="school" />
      </div>
    </div>
  );
}
