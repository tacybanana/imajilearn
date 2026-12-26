"use client";

import { api, asApiError, call, type Schemas } from "./shared";
import { useAction, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import { DoorOpenIcon, RefreshCwIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { showCode } from "../../classwork/room-code";
import { ClassPage, classYear, loadClassrooms, Problem } from "../../classwork/shell";
import { useNotify } from "../../notify";
import { Skeleton } from "../../skeleton";
import { Controls } from "./controls";
import { PinCards, Pins } from "./pins";
import { ShareForm, type Share } from "./share-form";
import { Work } from "./work";
import "./rooms.css";

type Classroom = Schemas["Classroom"];
type Room = Schemas["Room"];

export function Rooms({ startId, share }: { startId?: string; share?: Share }) {
  const { t } = useI18n();
  const list = useLoad("classrooms", loadClassrooms);
  const [id, setId] = useState(startId);
  const classroom = list.data?.find((item) => item.id === id) ?? list.data?.[0];
  const room = useLoad(classroom?.id ?? null, () => call(api.GET("/api/v1/classrooms/{id}/portal", { params: { path: { id: classroom!.id } } })));
  const pick = classroom && (
    <>
      <select className="input" aria-label={t("portal.selectClass")} value={classroom.id} onChange={(event) => setId(event.target.value)}>
        {list.data!.map((item) => (
          <option key={item.id} value={item.id}>
            {t("portal.className", { name: item.name, grade: item.grade, year: classYear(item) })}
          </option>
        ))}
      </select>
      <button type="button" className="btn" disabled={room.loading} onClick={room.reload}>
        <RefreshCwIcon size={17} aria-hidden />
        {t("portal.reload")}
      </button>
    </>
  );
  return (
    <ClassPage title={t("portal.classroom")} actions={pick} classroomId={classroom?.id}>
      {!list.data ? (
        list.error ? (
          <Problem error={list.error} retry={list.reload} />
        ) : (
          <Skeleton kind="schedule-page" label={t("portal.loadingClassroom")} />
        )
      ) : !classroom ? (
        <section className="empty">
          <UsersIcon size={38} aria-hidden />
          <h2>{t("portal.noClassesYet")}</h2>
          <p>{t("portal.addClassFirst")}</p>
          <Link href="/kelas" className="btn btn-primary">
            {t("portal.openClassAndStudentRoster")}
          </Link>
        </section>
      ) : room.data ? (
        <OpenRoom key={classroom.id} classroom={classroom} room={room.data} share={share} reload={room.reload} />
      ) : room.error ? (
        <Problem error={room.error} retry={room.reload} />
      ) : (
        <Skeleton label={t("portal.loadingClassPortal")} />
      )}
    </ClassPage>
  );
}

type RoomProps = { classroom: Classroom; room: Room; share?: Share; reload: () => void };

function OpenRoom({ classroom, room: { portal, assignments }, share, reload }: RoomProps) {
  // The cards exist only here. The server keeps no PIN that it could show again.
  const [cards, setCards] = useState<Schemas["PINCard"][]>([]);
  const [sharing, setSharing] = useState(share !== undefined);
  const [selected, setSelected] = useState<string>();
  if (!portal) return <Setup classroom={classroom} sharing={share !== undefined} onOpened={reload} />;
  return (
    <div className="portal">
      <Controls classroom={classroom} portal={portal} reload={reload} />
      {cards.length > 0 && <PinCards cards={cards} classroom={classroom} code={portal.code} onClose={() => setCards([])} />}
      <Pins classroom={classroom} portal={portal} onCards={setCards} reload={reload} />
      <ShareForm
        classroom={classroom}
        share={share}
        open={sharing}
        onOpen={setSharing}
        onShared={(id) => {
          setSharing(false);
          setSelected(id);
          reload();
        }}
      />
      <Work classroom={classroom} code={portal.code} assignments={assignments} selected={selected} onSelect={setSelected} onShare={() => setSharing(true)} reload={reload} />
    </div>
  );
}

function Setup({ classroom, sharing, onOpened }: { classroom: Classroom; sharing: boolean; onOpened: () => void }) {
  const { t } = useI18n();
  const notify = useNotify();
  const errorText = useErrorText();
  const { run, busy } = useAction();
  const [agreed, setAgreed] = useState(false);
  const open = () =>
    run(() =>
      call(api.PUT("/api/v1/classrooms/{id}/portal", { params: { path: { id: classroom.id } }, body: { open: true, notice: agreed } })).then(
        ({ code }) => {
          notify(t("portal.classroomOpenedWithCode", { code: showCode(code) }));
          onOpened();
        },
        (error) => notify(errorText(asApiError(error)), "error"),
      ),
    );
  return (
    <section className="card portal-setup" aria-labelledby="portal-setup">
      <h2 id="portal-setup">
        {t("portal.openClassroomFor")} {classroom.name}
      </h2>
      {sharing && (
        <div className="banner is-info" role="status">
          <span>{t("portal.shareWaits")}</span>
        </div>
      )}
      <p className="quiet">{t("portal.howStudentsSignIn")}</p>
      <form
        className="portal"
        onSubmit={(event) => {
          event.preventDefault();
          void open();
        }}
      >
        <label className="portal-check">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} required />
          <span>{t("portal.notice")}</span>
        </label>
        <div>
          <button className="btn btn-primary" disabled={!agreed || busy}>
            <DoorOpenIcon size={18} aria-hidden />
            {t(busy ? "portal.opening" : "portal.openClassroom")}
          </button>
        </div>
      </form>
    </section>
  );
}
