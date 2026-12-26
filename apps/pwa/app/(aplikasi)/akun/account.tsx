"use client";

import { LanguageSwitcher } from "@guru/brand";
import { Mascot } from "@guru/mascot";
import { useNotify } from "@guru/notify";
import { Confirm, Dialog, signOut, useAccount, useI18n } from "@imajilearn/ui";
import { GoogleLink, PasswordForm, ProfileForm } from "@imajilearn/ui/auth";
import { LinkIcon, LockKeyholeIcon, LogOutIcon, PencilLineIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { PageTitle } from "../shell";
import "./account.css";

type Open = "profile" | "password" | "google" | "logout";

export function Account() {
  const { t } = useI18n();
  const { me } = useAccount();
  const router = useRouter();
  const notify = useNotify();
  // Google sends people back here with a reason when connecting failed.
  const [open, setOpen] = useState<Open | undefined>(useSearchParams().has("galat") ? "google" : undefined);
  const close = () => setOpen(undefined);
  const saved = (message: string) => {
    notify(message);
    close();
  };
  return (
    <>
      <PageTitle title={t("pwa.account")}>
        <LanguageSwitcher />
      </PageTitle>
      <div className="profile-card">
        <span className="profile-initial" aria-hidden>
          {me.name.trim().charAt(0).toLocaleUpperCase("id")}
        </span>
        <h2>{me.name}</h2>
        <p>{me.email}</p>
        {me.school && <p>{[me.school, me.grade > 0 && t("pwa.gradeName", { grade: me.grade })].filter(Boolean).join(" · ")}</p>}
      </div>
      <div className="account-actions">
        <button type="button" onClick={() => setOpen("profile")}>
          <PencilLineIcon size={20} aria-hidden />
          {t("pwa.editProfile")}
        </button>
        <button type="button" onClick={() => setOpen("password")}>
          <LockKeyholeIcon size={20} aria-hidden />
          {t("pwa.changePassword")}
        </button>
        <button type="button" onClick={() => setOpen("google")}>
          <LinkIcon size={20} aria-hidden />
          {t("pwa.googleAccount")}
        </button>
        <button type="button" className="is-danger" onClick={() => setOpen("logout")}>
          <LogOutIcon size={20} aria-hidden />
          {t("pwa.logout")}
        </button>
      </div>
      <div className="account-mascot" aria-hidden>
        <Mascot kind="pen" mood="calm" />
      </div>
      {open === "profile" && (
        <Dialog title={t("pwa.editProfile")} onClose={close}>
          <ProfileForm teaching onSaved={saved} />
        </Dialog>
      )}
      {open === "password" && (
        <Dialog title={t("pwa.changePassword")} onClose={close}>
          <PasswordForm onSaved={saved} />
        </Dialog>
      )}
      {open === "google" && (
        <Dialog title={t("pwa.googleAccount")} onClose={close}>
          <GoogleLink surface="pwa" basePath="/app" />
        </Dialog>
      )}
      {open === "logout" && (
        <Confirm
          title={t("pwa.confirmLogout")}
          body={<p>{me.email}</p>}
          action={t("pwa.logout")}
          pending={t("pwa.processing")}
          danger
          onConfirm={async () => {
            await signOut();
            router.replace("/masuk");
          }}
          onClose={close}
        />
      )}
    </>
  );
}
