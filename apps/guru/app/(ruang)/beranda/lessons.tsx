"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { dayIn, useAccount, useI18n, useLoad } from "@imajilearn/ui";
import { clock } from "@imajilearn/ui/official";
import { ArrowRightIcon, CheckIcon, NotebookPenIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SessionSheet } from "../../classwork/session-sheet";
import { termOf } from "../../classwork/term";
import { Mascot } from "../../mascot";
import { Skeleton } from "../../skeleton";

type Slot = Schemas["Slot"];

export async function loadLessons(day: string) {
  const [schedule, journal] = await Promise.all([
    call(api.GET("/api/v1/schedule", { params: { query: termOf(day) } })),
    // Without the journal only the "Tercatat" badge is missing.
    call(api.GET("/api/v1/journal", { params: { query: { month: day.slice(0, 7) } } })).catch(() => undefined),
  ]);
  const recorded = new Set(journal?.logs.filter((log) => log.day === day).map((log) => log.slotId));
  const weekday = new Date(day).getUTCDay();
  return { slots: schedule.items.filter((slot) => slot.weekday === weekday), recorded, empty: schedule.items.length === 0 };
}

/** Minutes since midnight in a time zone. */
function minuteIn(timeZone: string, now: Date) {
  const [hours, minutes] = now.toLocaleTimeString("sv-SE", { timeZone, hour: "2-digit", minute: "2-digit" }).split(":").map(Number) as [number, number];
  return hours * 60 + minutes;
}

export function Lessons({ now }: { now: Date }) {
  const { t } = useI18n();
  const { me } = useAccount();
  const day = dayIn(me.timezone, now);
  const minute = minuteIn(me.timezone, now);
  const [teaching, setTeaching] = useState<Slot>();
  const { data, error, reload } = useLoad(day, () => loadLessons(day));
  useEffect(() => {
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reload]);
  return (
    <section className="home-section" aria-labelledby="lessons-title">
      <h2 id="lessons-title">{t("home.today")}</h2>
      {data ? (
        data.slots.length > 0 ? (
          <ul className="lessons">
            {data.slots.map((slot) => {
              const ongoing = minute >= slot.start && minute < slot.end;
              const recorded = data.recorded.has(slot.id);
              return (
                <li key={slot.id} className={ongoing ? "is-ongoing" : undefined}>
                  <div className="lesson-time">
                    <time>{clock(slot.start)}</time>
                    <span>{clock(slot.end)}</span>
                  </div>
                  <div className="lesson-name">
                    <strong>{slot.subject}</strong>
                    <span>
                      {t("home.className", { name: slot.className })}
                      {ongoing && <span className="lesson-ongoing">{t("home.ongoing")}</span>}
                    </span>
                  </div>
                  <div className="lesson-actions">
                    {recorded && (
                      <span className="lesson-recorded">
                        <CheckIcon size={15} aria-hidden />
                        {t("home.recorded")}
                      </span>
                    )}
                    <button type="button" className="lesson-start" onClick={() => setTeaching(slot)}>
                      <NotebookPenIcon size={17} aria-hidden />
                      {t(recorded ? "home.viewEditLog" : "home.startClass")}
                    </button>
                  </div>
                  <Link className="lesson-open" href={`/buat-media?folder=${slot.subjectId}#materi`} aria-label={t("home.openNamedMaterial", { subject: slot.subject, name: slot.className })}>
                    {t("home.openMaterials")}
                    <ArrowRightIcon size={17} aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="home-empty">
            <div aria-hidden>
              <Mascot kind="correction" mood="calm" />
            </div>
            <div>
              <p>{t(data.empty ? "home.noScheduleTerm" : "home.noScheduleToday")}</p>
              {data.empty && (
                <Link className="text-link" href="/jadwal?baru=1">
                  <PlusIcon size={17} aria-hidden />
                  {t("home.addSchedule")}
                </Link>
              )}
            </div>
          </div>
        )
      ) : error ? (
        <div className="home-error" role="alert">
          <p>{t("home.scheduleError")}</p>
          <button type="button" className="btn" onClick={reload}>
            {t("retry")}
          </button>
        </div>
      ) : (
        <Skeleton kind="schedule" label={t("home.loadingSchedule")} />
      )}
      {teaching && <SessionSheet lesson={teaching} day={day} onClose={() => setTeaching(undefined)} onChanged={reload} />}
    </section>
  );
}
