"use client";

import { Notice, useI18n } from "@imajilearn/ui";
import { LoginScreen } from "@imajilearn/ui/auth";
import { GraduationCapIcon, PresentationIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { readCode } from "../../classwork/room-code";

const roles = [
  { id: "guru", label: "auth.teacher", Icon: PresentationIcon },
  { id: "murid", label: "auth.student", Icon: GraduationCapIcon },
] as const;

/** Teachers sign in here. Students only leave the code of their class, because they have no account. */
export function SignIn() {
  const { t } = useI18n();
  const [role, setRole] = useState<(typeof roles)[number]["id"]>("guru");
  const tabs = (
    <div className="auth-roles" role="group" aria-label={t("auth.role")}>
      {roles.map(({ id, label, Icon }) => (
        <button key={id} type="button" aria-pressed={role === id} onClick={() => setRole(id)}>
          <Icon size={18} aria-hidden />
          {t(label)}
        </button>
      ))}
    </div>
  );
  if (role === "guru") return <LoginScreen surface="guru" tabs={tabs} />;
  return (
    <>
      <h1>{t("auth.joinClassroom")}</h1>
      {tabs}
      <StudentCode />
    </>
  );
}

function StudentCode() {
  const { t } = useI18n();
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(false);
  return (
    <form
      className="form auth-student"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const code = readCode(typed);
        if (code) router.push(`/ruang/${code}`);
        else setWrong(true);
      }}
    >
      <div className="field">
        <label htmlFor="class-code">{t("auth.classCode")}</label>
        <input
          id="class-code"
          className="input"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          placeholder={t("auth.classCodeExample")}
          aria-describedby="class-code-help"
          aria-invalid={wrong || undefined}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value.toUpperCase());
            setWrong(false);
          }}
        />
        <p id="class-code-help" className="auth-student-help">
          {t("auth.studentHelp")}
        </p>
      </div>
      <button className="btn btn-primary btn-block">{t("auth.join")}</button>
      {wrong && <Notice tone="danger">{t("auth.invalidCode")}</Notice>}
      <p className="auth-switch">
        {t("auth.activeSession")} <Link href="/ruang">{t("auth.studentHome")}</Link>
      </p>
    </form>
  );
}
