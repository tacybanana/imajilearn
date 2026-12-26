"use client";

import { useI18n } from "@imajilearn/ui";
import { CheckIcon, CircleHelpIcon, DicesIcon, FolderIcon, MicVocalIcon, PauseIcon, RotateCcwIcon, ShuffleIcon } from "lucide-react";
import Image from "next/image";
import { useState, type ReactNode } from "react";

const names = ["Ayu", "Bima", "Citra", "Dimas", "Eka"];

/** Screens that only illustrate are hidden from assistive technology. Live ones are not. */
function Phone({ children, live }: { children: ReactNode; live?: boolean }) {
  return (
    <div className="phone" aria-hidden={live ? undefined : true}>
      <div className="phone-screen">{children}</div>
    </div>
  );
}

export function MediaPhone() {
  const { t } = useI18n();
  return (
    <Phone>
      <Image className="phone-picture" src="/demo/bacaan-fotosintesis-2.webp" alt="" width={1200} height={900} sizes="300px" />
      <strong className="phone-title">{t("landing.mock.topic")}</strong>
      <p>{t("landing.mock.reading")}</p>
      <div className="phone-player">
        <span>
          <PauseIcon size={16} />
        </span>
        <i />
      </div>
      <div className="phone-chips">
        <span>
          <CircleHelpIcon size={14} />
          {t("landing.media.quiz")}
        </span>
        <span>
          <MicVocalIcon size={14} />
          {t("song")}
        </span>
      </div>
    </Phone>
  );
}

export function PinPhone() {
  const { t } = useI18n();
  const [pin, setPin] = useState("");
  const open = pin.length === 4;
  const press = (digit: number) => !open && setPin(pin + digit);
  return (
    <Phone live>
      <div className="pin">
        <span className="pin-avatar" aria-hidden>
          {open ? <CheckIcon size={30} /> : "A"}
        </span>
        <strong className="phone-title">{t("landing.pin.hello")}</strong>
        <p role="status">{t(open ? "landing.pin.open" : "landing.pin.prompt")}</p>
        <div className="pin-dots" role="img" aria-label={t("landing.pin.count", { count: pin.length })}>
          {[0, 1, 2, 3].map((index) => (
            <i key={index} data-filled={index < pin.length ? "" : undefined} />
          ))}
        </div>
        <div className="pin-keys">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((digit) => (
            <button key={digit} type="button" className={digit === 0 ? "pin-zero" : undefined} onClick={() => press(digit)}>
              {digit}
            </button>
          ))}
          <button type="button" onClick={() => setPin("")} aria-label={t("landing.pin.clear")}>
            <RotateCcwIcon size={20} aria-hidden />
          </button>
        </div>
      </div>
    </Phone>
  );
}

const lessons = [
  ["07.30", "science", true],
  ["09.15", "math", false],
  ["10.30", "language", false],
] as const;

export function SchedulePhone() {
  const { t } = useI18n();
  return (
    <Phone>
      <strong className="phone-title">{t("landing.mock.today")}</strong>
      {lessons.map(([time, subject, done]) => (
        <div className="phone-lesson" key={time} data-subject={subject}>
          <small>{time}</small>
          <b>{t(`landing.mock.${subject}`)}</b>
          <span data-done={done ? "" : undefined}>
            {done && <CheckIcon size={13} />}
            {t(done ? "landing.mock.recorded" : "schedule.startClass")}
          </span>
        </div>
      ))}
    </Phone>
  );
}

export function AttendancePhone() {
  const { t } = useI18n();
  return (
    <Phone>
      <strong className="phone-title">{t("landing.mock.class")}</strong>
      <ul className="phone-roll">
        {names.map((name, index) => (
          <li key={name}>
            <span>{name}</span>
            <b data-status={"HHSHI".charAt(index)}>{t(`attendance.${"HHSHI".charAt(index)}`)}</b>
          </li>
        ))}
      </ul>
    </Phone>
  );
}

export function JournalPhone() {
  const { t } = useI18n();
  return (
    <Phone>
      <strong className="phone-title">{t("landing.mock.science")}</strong>
      <div className="phone-chips">
        <span data-on="">{t("landing.mock.taught")}</span>
        <span>{t("landing.mock.replaced")}</span>
      </div>
      <div className="phone-field">
        <small>{t("landing.mock.topicLabel")}</small>
        {t("landing.mock.topic")}
      </div>
      <div className="phone-field">
        <small>{t("landing.mock.reflectionLabel")}</small>
        {t("landing.mock.reflection")}
      </div>
      <div className="phone-save">{t("landing.mock.save")}</div>
    </Phone>
  );
}

export function FolderPhone() {
  const { t } = useI18n();
  return (
    <Phone>
      <strong className="phone-title">{t("landing.mock.library")}</strong>
      <div className="phone-folders">
        {["science", "math", "language", "civics", "art", "sport"].map((subject) => (
          <span key={subject} data-subject={subject}>
            <FolderIcon size={24} />
            {t(`landing.mock.${subject}`)}
          </span>
        ))}
      </div>
    </Phone>
  );
}

/** Nobody is picked twice until the round is over. */
export function PickerPhone() {
  const { t } = useI18n();
  const [picked, setPicked] = useState<string[]>([]);
  const complete = picked.length === names.length;
  function pick() {
    const round = complete ? [] : picked;
    const waiting = names.filter((name) => !round.includes(name));
    setPicked([...round, waiting[Math.floor(Math.random() * waiting.length)]!]);
  }
  return (
    <Phone live>
      <div className="picker">
        <p role="status">
          <span key={picked.length}>{picked.at(-1) ?? <DicesIcon size={52} aria-hidden />}</span>
        </p>
        <ul>
          {names.map((name) => (
            <li key={name} data-picked={picked.includes(name) ? "" : undefined}>
              {name}
            </li>
          ))}
        </ul>
        <button type="button" onClick={pick}>
          <ShuffleIcon size={17} aria-hidden />
          {t(complete ? "landing.mock.newRound" : "landing.mock.pick")}
        </button>
      </div>
    </Phone>
  );
}

export function NotesPhone() {
  const { t } = useI18n();
  return (
    <Phone>
      <strong className="phone-title">Citra</strong>
      {["positive", "p5", "coaching"].map((note) => (
        <div className="phone-note" key={note} data-note={note}>
          <small>{t(`landing.mock.${note}`)}</small>
          {t(`landing.mock.${note}Note`)}
        </div>
      ))}
    </Phone>
  );
}
