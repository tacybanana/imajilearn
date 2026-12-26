"use client";

import { useAccount, useI18n, useLoad } from "@imajilearn/ui";
import { UploadIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import "../../studio/studio.css";
import { Mascot } from "../../mascot";
import { Skeleton } from "../../skeleton";
import { UploadDialog } from "../../studio/upload";
import { loadSubjects } from "../../classwork/shell";
import { Lessons } from "./lessons";
import { RecentMaterials } from "./recent";

const greeting = (hour: number) => (hour < 11 ? "morning" : hour < 15 ? "afternoon" : hour < 18 ? "lateAfternoon" : "evening");

/** The current time, checked twice a minute. Undefined on the server, whose clock is not the teacher's. */
export function useNow() {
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
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const subjects = useLoad(uploading ? "subjects" : null, loadSubjects);
  return (
    <>
      <section className="welcome" aria-labelledby="welcome-title">
        <div>
          <p className="welcome-greeting">{t(`home.${now ? greeting(now.getHours()) : "hello"}`)},</p>
          <h1 id="welcome-title">{me.name}</h1>
          {now && <time>{now.toLocaleDateString(lang === "en" ? "en-GB" : "id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time>}
          <button type="button" className="btn btn-primary" onClick={() => setUploading(true)}>
            <UploadIcon size={20} aria-hidden />
            {t("home.upload")}
          </button>
        </div>
        <div className="welcome-characters" aria-hidden>
          <Mascot kind="book" />
          <Mascot kind="pencil" mood="think" />
        </div>
      </section>
      <div className="home-columns">
        {now ? <Lessons now={now} /> : <Skeleton kind="schedule" label={t("home.loadingSchedule")} />}
        <RecentMaterials />
      </div>
      {subjects.data && <UploadDialog subjects={subjects.data} onClose={() => setUploading(false)} onSaved={(material) => router.push(`/materi/${material.id}`)} />}
    </>
  );
}
