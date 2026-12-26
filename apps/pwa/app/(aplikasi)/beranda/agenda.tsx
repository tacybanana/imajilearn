"use client";

import { loadLessons } from "@guru/(ruang)/beranda/lessons";
import { SessionSheet } from "@guru/classwork/session-sheet";
import { Problem, useToday } from "@guru/classwork/shell";
import { Mascot } from "@guru/mascot";
import { Skeleton } from "@guru/skeleton";
import type { Schemas } from "@imajilearn/api-client";
import { useI18n, useLoad } from "@imajilearn/ui";
import { clock } from "@imajilearn/ui/official";
import { Clock3Icon, UsersRoundIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AgendaLinks, LessonActions } from "../lesson";

/** Today's lessons as cards to swipe through. */
export function Agenda() {
  const { t } = useI18n();
  const day = useToday();
  const [teaching, setTeaching] = useState<Schemas["Slot"]>();
  const { data, error, reload } = useLoad(day, () => loadLessons(day));
  useEffect(() => {
    const timer = setInterval(reload, 60_000);
    return () => clearInterval(timer);
  }, [reload]);
  return (
    <section aria-labelledby="today-title">
      <h2 id="today-title">{t("pwa.todaySchedule")}</h2>
      {!data ? (
        error ? (
          <Problem error={error} retry={reload} />
        ) : (
          <Skeleton kind="schedule" label={t("pwa.loadingSchedule")} />
        )
      ) : data.slots.length === 0 ? (
        <div className="home-no-lessons">
          <Mascot kind="correction" mood="calm" />
          <div>
            <p>{t("pwa.noScheduleToday")}</p>
            <Link href="/jadwal">{t("pwa.addLesson")}</Link>
          </div>
        </div>
      ) : (
        <div className="home-lessons">
          {data.slots.map((slot) => (
            <div key={slot.id} className="home-lesson">
              <span className="home-lesson-class">
                <UsersRoundIcon size={14} aria-hidden />
                {t("pwa.className", { name: slot.className })}
              </span>
              <Mascot kind="pen" mood="calm" />
              <h3>
                <Link href="/jadwal">{slot.subject}</Link>
              </h3>
              <span className="home-lesson-time">
                <Clock3Icon size={18} aria-hidden />
                <time>
                  {clock(slot.start)} - {clock(slot.end)}
                </time>
              </span>
              <LessonActions slot={slot} recorded={data.recorded.has(slot.id)} onOpen={() => setTeaching(slot)} />
            </div>
          ))}
        </div>
      )}
      <AgendaLinks toolkit />
      {teaching && <SessionSheet lesson={teaching} day={day} onClose={() => setTeaching(undefined)} onChanged={reload} />}
    </section>
  );
}
