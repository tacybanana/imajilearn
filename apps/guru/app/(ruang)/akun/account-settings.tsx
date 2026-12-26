"use client";

import { Tabs, Toast, useI18n, useTab } from "@imajilearn/ui";
import { GoogleLink, PasswordForm, ProfileForm } from "@imajilearn/ui/auth";
import { LockKeyholeIcon, UserRoundIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Mascot } from "../../mascot";

export function AccountSettings() {
  const { t } = useI18n();
  const [saved, setSaved] = useState<string>();
  const tabs = [
    { id: "profil", label: t("nav.profile"), icon: UserRoundIcon },
    { id: "masuk", label: t("account.signInMethods"), icon: LockKeyholeIcon },
  ];
  // Google sends people back here with a reason when connecting failed.
  const tab = useTab(tabs, useSearchParams().has("galat") ? "masuk" : "profil");
  return (
    <div className="account">
      <div className="account-heading">
        <h1>{t("account.settings")}</h1>
        <div aria-hidden>
          <Mascot kind="pen" mood="calm" />
        </div>
      </div>
      <Tabs label={t("account.settings")} tabs={tabs} current={tab} />
      {tab === "profil" ? (
        <ProfileForm teaching onSaved={setSaved} />
      ) : (
        <>
          <PasswordForm onSaved={setSaved} />
          <GoogleLink surface="guru" />
        </>
      )}
      {saved && (
        <Toast art={<Mascot />} onDone={() => setSaved(undefined)}>
          {saved}
        </Toast>
      )}
    </div>
  );
}
