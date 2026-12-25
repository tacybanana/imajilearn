"use client";

import { useAccount, useI18n } from "@imajilearn/ui";
import { useEffect, useState } from "react";
import { Mascot } from "../../mascot";
import { Skeleton } from "../../skeleton";
import { Lessons } from "./lessons";

const greeting = (hour: number) => (hour < 11 ? "morning" : hour < 15 ? "afternoon" : hour < 18 ? "lateAfternoon" : "evening");

/** The current time, checked twice a minute. Undefined on the server, whose clock is not the teacher's. */
function useNow() {
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    const update = () => setNow(new Date());
    const first = setTimeout(update);
    const timer = setInterval(update, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  return now;
}

export function Home() {
  const { t, lang } = useI18n();
  const { me } = useAccount();
  const now = useNow();
  return (
    <>
      <section className="welcome" aria-labelledby="welcome-title">
        <div>
          <p className="welcome-greeting">{t(`home.${now ? greeting(now.getHours()) : "hello"}`)},</p>
          <h1 id="welcome-title">{me.name}</h1>
          {now && <time>{now.toLocaleDateString(lang === "en" ? "en-GB" : "id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time>}
        </div>
        <div className="welcome-characters" aria-hidden>
          <Mascot kind="book" />
          <Mascot kind="pencil" mood="think" />
        </div>
      </section>
      <div className="home-columns">{now ? <Lessons now={now} /> : <Skeleton kind="schedule" label={t("home.loadingSchedule")} />}</div>
    </>
  );
}
