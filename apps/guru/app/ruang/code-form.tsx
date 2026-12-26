"use client";

import type { ApiError } from "@imajilearn/api-client";
import { useErrorText, useI18n } from "@imajilearn/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { readCode } from "../classwork/room-code";
import { Mascot } from "../mascot";

export function CodeForm({ problem }: { problem?: ApiError }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(false);
  const message = wrong ? t("room.codeFormat") : problem && errorText(problem);
  return (
    <div className="room-center">
      <section className="room-card" aria-labelledby="room-entry">
        <div className="room-entry-head">
          <Mascot kind="book" />
          <div>
            <h1 id="room-entry">{t("room.joinYourClassroom")}</h1>
            <p className="room-muted">{t("room.askForCode")}</p>
          </div>
        </div>
        <form
          className="room-code-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            const code = readCode(typed);
            if (code) router.push(`/ruang/${code}`);
            else setWrong(true);
          }}
        >
          <label htmlFor="room-code">{t("room.classCode")}</label>
          <input
            id="room-code"
            className="room-code-input"
            placeholder="K7Q-M3P"
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={wrong || undefined}
            aria-describedby={message ? "room-code-problem" : undefined}
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value.toUpperCase());
              setWrong(false);
            }}
          />
          <button className="room-btn is-primary">{t("room.joinClass")}</button>
          {message && (
            <p id="room-code-problem" className="room-alert" role="alert">
              {message}
            </p>
          )}
        </form>
        <p className="room-muted is-small">
          {t("room.areYouATeacher")} <Link href="/masuk">{t("room.signInAsATeacher")}</Link>
        </p>
      </section>
    </div>
  );
}
