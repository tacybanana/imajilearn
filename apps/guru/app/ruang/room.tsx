"use client";

import { ApiError, api, call, type Schemas } from "@imajilearn/api-client";
import { useAction, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { LogOutIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "../brand";
import { readCode } from "../classwork/room-code";
import { Skeleton } from "../skeleton";
import { CodeForm } from "./code-form";
import { clearDrafts } from "./drafts";
import { Home } from "./home";
import { SignIn } from "./sign-in";
import { Task } from "./task";

type Session = Schemas["StudentSession"];

/** A session only counts for the class in the address. Any other code asks who is there, even on a device that is signed in elsewhere. */
async function enter(code: string | undefined): Promise<{ session?: Session; roster?: Schemas["Roster"] }> {
  const session = await call(api.GET("/api/v1/student/session")).catch((error: ApiError) => {
    if (error.status === 401 || (code && error.status === 403)) return undefined;
    throw error;
  });
  if (!code || session?.code === code) return { session };
  return { roster: await call(api.GET("/api/v1/rooms/{code}", { params: { path: { code } } })) };
}

export function Room({ typed, taskId }: { typed?: string; taskId?: string }) {
  const { t } = useI18n();
  const code = typed === undefined ? undefined : readCode(decodeURIComponent(typed));
  const wrong = typed !== undefined && !code;
  const state = useLoad(wrong ? null : (code ?? ""), () => enter(code));
  const session = state.data?.session;
  const roster = state.data?.roster;
  let content: ReactNode = <Skeleton label={t("room.loadingClassroom")} />;
  if (session) content = taskId ? <Task key={session.student.id} id={taskId} session={session} again={state.reload} /> : <Home session={session} again={state.reload} />;
  else if (roster) content = <SignIn roster={roster} onSignedIn={state.reload} />;
  else if (wrong) content = <RoomProblem>{t("room.invalidCode")}</RoomProblem>;
  else if (state.error) content = code ? <Refused error={state.error} /> : <CodeForm problem={state.error} />;
  else if (state.data) content = <CodeForm />;
  return (
    <div className="room">
      <Header session={session} onSignedOut={state.reload} />
      <main id="main" className="room-main">
        {content}
      </main>
    </div>
  );
}

function Header({ session, onSignedOut }: { session?: Session; onSignedOut: () => void }) {
  const { t } = useI18n();
  const { run, busy } = useAction();
  const signOut = () =>
    run(async () => {
      await call(api.DELETE("/api/v1/student/session"));
      clearDrafts();
      onSignedOut();
    });
  return (
    <header className="room-header">
      <div className="room-header-inner">
        <Link href="/ruang" className="room-brand" aria-label={t("room.brand")}>
          <Image src="/brand/imajilearn-mark.svg" alt="" width={36} height={36} priority />
          <span>{t("room.classroom")}</span>
        </Link>
        <LanguageSwitcher className="room-language" />
        {session && (
          <div className="room-user">
            <span className="room-user-badge">
              {session.classroom} · No. {session.student.rollNumber} {session.student.name}
            </span>
            <button type="button" className="room-sign-out" disabled={busy} onClick={signOut}>
              <LogOutIcon size={16} aria-hidden />
              {t(busy ? "room.signingOut" : "room.signOut")}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

function Refused({ error }: { error: ApiError }) {
  const errorText = useErrorText();
  return <RoomProblem>{errorText(error)}</RoomProblem>;
}

/** Says why a class or assignment stays closed, and offers another code. */
export function RoomProblem({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="room-center">
      <section className="room-card">
        <h1>{t("room.classroom")}</h1>
        <p className="room-alert" role="alert">
          {children}
        </p>
        <div>
          <Link href="/ruang" className="room-btn is-primary">
            {t("room.enterCode")}
          </Link>
        </div>
      </section>
    </div>
  );
}
