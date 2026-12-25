"use client";

import { useAccount, useI18n, useLoad } from "@imajilearn/ui";
import { ArrowRightIcon, FileTextIcon } from "lucide-react";
import Link from "next/link";
import { Mascot } from "../../mascot";
import { Skeleton } from "../../skeleton";
import { loadMaterials } from "../../studio/load";
import { recentIds } from "../../studio/recent";

async function loadRecent(accountId: string) {
  const items = await loadMaterials();
  return recentIds(accountId)
    .flatMap((id) => items.find((item) => item.id === id && !item.archived) ?? [])
    .slice(0, 4);
}

export function RecentMaterials() {
  const { t } = useI18n();
  const { me } = useAccount();
  const { data, error, reload } = useLoad(me.id, () => loadRecent(me.id));
  return (
    <section className="home-section" aria-labelledby="recent-title">
      <h2 id="recent-title">{t("home.recent")}</h2>
      {data ? (
        data.length > 0 ? (
          <ul className="recents">
            {data.map((material) => (
              <li key={material.id}>
                <Link href={`/materi/${material.id}`}>
                  <span className="recent-icon">
                    <FileTextIcon size={23} aria-hidden />
                  </span>
                  <strong>{material.title}</strong>
                  <ArrowRightIcon size={18} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="home-empty">
            <div aria-hidden>
              <Mascot kind="book" mood="calm" />
            </div>
            <div>
              <p>{t("home.noRecent")}</p>
              <Link className="text-link" href="/buat-media#materi">
                {t("home.openMaterials")}
                <ArrowRightIcon size={17} aria-hidden />
              </Link>
            </div>
          </div>
        )
      ) : error ? (
        <div className="home-error" role="alert">
          <p>{t("home.recentError")}</p>
          <button type="button" className="btn" onClick={reload}>
            {t("retry")}
          </button>
        </div>
      ) : (
        <Skeleton label={t("home.loadingRecent")} />
      )}
    </section>
  );
}
