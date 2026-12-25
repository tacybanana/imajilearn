"use client";

import { type ApiError, api, call, type Schemas } from "@imajilearn/api-client";
import { useAction, useErrorText, useI18n } from "@imajilearn/ui";
import { KeyRoundIcon } from "lucide-react";
import { useState } from "react";
import { showCode } from "../classwork/room-code";

type Entry = Schemas["RosterEntry"];
type Props = { roster: Schemas["Roster"]; onSignedIn: () => void };

export function SignIn({ roster, onSignedIn }: Props) {
  const { t } = useI18n();
  const [student, setStudent] = useState<Entry>();
  return (
    <div className="room-center is-wide">
      <section className="room-card" aria-labelledby="room-names">
        <div>
          <span className="room-pill is-info">{t("room.classAndCode", { name: roster.classroom, code: showCode(roster.code) })}</span>
          <h1 id="room-names">{t(student ? "room.enterYourPin" : "room.whatsYourName")}</h1>
          {(student || roster.students.length > 0) && (
            <p className="room-muted">{student ? t("room.greetForPin", { name: student.name, number: student.rollNumber }) : t("room.tapYourName")}</p>
          )}
        </div>
        {student ? (
          <PinPad code={roster.code} student={student} onSignedIn={onSignedIn} onBack={() => setStudent(undefined)} />
        ) : roster.students.length === 0 ? (
          <div className="room-empty">{t("room.noStudentsYet")}</div>
        ) : (
          <div className="room-names">
            {roster.students.map((entry) => (
              <button key={entry.id} type="button" className="room-name" onClick={() => setStudent(entry)}>
                <span>No. {entry.rollNumber}</span>
                <strong>{entry.name}</strong>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function usePinProblem() {
  const { t } = useI18n();
  const errorText = useErrorText();
  return (error: ApiError) => {
    if (error.code === "PIN_LOCKED") return t("room.pinLockedFor", { count: error.count });
    if (error.code === "PIN_BLOCKED") return t("room.pinLocked");
    if (error.code === "PIN_INVALID") return error.count ? t("room.pinRemaining", { count: error.count }) : t("room.invalidPin");
    return errorText(error);
  };
}

type PinProps = { code: string; student: Entry; onSignedIn: () => void; onBack: () => void };

function PinPad({ code, student, onSignedIn, onBack }: PinProps) {
  const { t } = useI18n();
  const problem = usePinProblem();
  const [pin, setPin] = useState("");
  const { run, busy, error, clear } = useAction();
  const type = (next: string) => {
    if (busy) return;
    clear();
    setPin(next.replace(/\D/g, "").slice(0, 4));
  };
  const submit = () =>
    run(() => call(api.POST("/api/v1/rooms/{code}/session", { params: { path: { code } }, body: { studentId: student.id, pin } }))).then((ok) => {
      setPin("");
      if (ok) onSignedIn();
    });
  return (
    <form
      className="room-pin"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="room-pin-boxes" aria-hidden>
        {[0, 1, 2, 3].map((place) => (
          <span key={place} className={pin[place] ? "is-filled" : undefined}>
            {pin[place] && "•"}
          </span>
        ))}
      </div>
      <label htmlFor="room-pin">{t("room.typeYourPin")}</label>
      <input
        id="room-pin"
        type="password"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={4}
        placeholder="••••"
        value={pin}
        onChange={(event) => type(event.target.value)}
      />
      <div className="room-keypad" role="group" aria-label={t("room.pinKeypad")}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
          <button key={digit} type="button" disabled={busy} onClick={() => type(pin + digit)}>
            {digit}
          </button>
        ))}
        <button type="button" className="is-action" disabled={busy || !pin} onClick={() => type("")}>
          {t("room.clear")}
        </button>
        <button type="button" disabled={busy} onClick={() => type(`${pin}0`)}>
          0
        </button>
        <button type="button" className="is-action" disabled={busy || !pin} onClick={() => type(pin.slice(0, -1))}>
          {t("room.delete")}
        </button>
      </div>
      {error && (
        <p className="room-alert" role="alert">
          {problem(error)}
        </p>
      )}
      <div className="room-pin-actions">
        <button className="room-btn is-primary" disabled={busy || pin.length < 4}>
          <KeyRoundIcon size={18} aria-hidden />
          {t(busy ? "room.checking" : "room.signIn")}
        </button>
        <button type="button" className="room-btn" disabled={busy} onClick={onBack}>
          {t("room.chooseADifferentName")}
        </button>
      </div>
    </form>
  );
}
