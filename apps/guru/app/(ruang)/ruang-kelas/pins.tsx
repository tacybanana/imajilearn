"use client";

import { useI18n } from "@imajilearn/ui";
import { QrCode } from "@imajilearn/ui/official";
import { ChevronDownIcon, KeyRoundIcon, LockOpenIcon, PrinterIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { showCode } from "../../classwork/room-code";
import { AskDelete, useNotify } from "../../notify";
import { api, call, roomPath, roomUrl, useRequest, type Schemas } from "./shared";

type Classroom = Schemas["Classroom"];
type Card = Schemas["PINCard"];

const states = {
  NONE: { label: "portal.noPinYet", look: "is-empty" },
  ACTIVE: { label: "portal.pinActive", look: "is-pass" },
  LOCKED: { label: "portal.temporarilyLocked", look: "is-provisional" },
  BLOCKED: { label: "portal.permanentlyLocked", look: "is-remedial" },
};

type Props = { classroom: Classroom; portal: Schemas["Portal"]; onCards: (cards: Card[]) => void; reload: () => void };

export function Pins({ classroom, portal: { students }, onCards, reload }: Props) {
  const { t } = useI18n();
  const notify = useNotify();
  const { act, send, busy } = useRequest(reload);
  const [shown, setShown] = useState(true);
  const [resetting, setResetting] = useState(false);
  const active = students.filter((student) => student.active);
  /** Without names, only students who have no PIN yet get one. */
  const issue = (studentIds: string[]) => call(api.POST("/api/v1/classrooms/{id}/portal/pins", { params: { path: { id: classroom.id } }, body: { studentIds } }));
  const issued = ({ cards }: Schemas["PINCards"]) => {
    if (cards.length > 0) onCards(cards);
    return cards.length > 0 ? t("portal.pinCardsIssued", { count: cards.length }) : t("portal.everyoneHasAPin");
  };
  const unlock = (student: Schemas["PortalStudent"]) =>
    send(
      call(api.DELETE("/api/v1/classrooms/{id}/portal/locks/{studentId}", { params: { path: { id: classroom.id, studentId: student.id } } })),
      t("portal.pinUnlockedFor", { name: student.name }),
    );
  return (
    <section className="card no-print" aria-labelledby="portal-pins">
      <div className="portal-head">
        <div>
          <h2 id="portal-pins">{t("portal.studentPins")}</h2>
          <p className="quiet">{t("portal.pinsHelp")}</p>
        </div>
        <div className="button-row">
          <button type="button" className="btn btn-primary" disabled={busy || active.length === 0} onClick={() => act(() => send(issue([]), issued))}>
            <KeyRoundIcon size={17} aria-hidden />
            {t("portal.issuePinsForNewStudents")}
          </button>
          {active.some(({ pin }) => pin !== "NONE") && (
            <button type="button" className="btn" disabled={busy} onClick={() => setResetting(true)}>
              {t("portal.resetAllPins")}
            </button>
          )}
          <button type="button" className="btn btn-plain" aria-expanded={shown} onClick={() => setShown(!shown)}>
            <ChevronDownIcon size={18} className={shown ? "chevron is-open" : "chevron"} aria-hidden />
            {t(shown ? "portal.hide" : "portal.showList")}
          </button>
        </div>
      </div>
      {active.length === 0 ? (
        <div className="empty">
          <p>{t("portal.noActiveStudents")}</p>
          <Link href={`/kelas?kelas=${classroom.id}`} className="btn">
            {t("portal.addStudentsToRoster")}
          </Link>
        </div>
      ) : (
        shown && (
          <div className="table-frame">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t("portal.number")}</th>
                  <th scope="col">{t("portal.studentName")}</th>
                  <th scope="col">{t("portal.pinStatus")}</th>
                  <th scope="col">{t("portal.activeSessions")}</th>
                  <th scope="col">{t("portal.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id}>
                    <td className="num">{student.rollNumber}</td>
                    <td>
                      <strong>{student.name}</strong> {!student.active && <span className="pill is-left">{t("portal.left")}</span>}
                    </td>
                    <td>
                      <span className={`pill ${states[student.pin].look}`}>{t(states[student.pin].label)}</span>
                    </td>
                    <td className="num">{student.sessions}</td>
                    <td>
                      {student.active ? (
                        <div className="portal-badges">
                          <button type="button" className="btn btn-mini" disabled={busy} onClick={() => act(() => send(issue([student.id]), issued))}>
                            <KeyRoundIcon size={13} aria-hidden />
                            {t(student.pin === "NONE" ? "portal.createPin" : "portal.resetPin")}
                          </button>
                          {(student.pin === "LOCKED" || student.pin === "BLOCKED") && (
                            <button type="button" className="btn btn-primary btn-mini" disabled={busy} onClick={() => act(() => unlock(student))}>
                              <LockOpenIcon size={13} aria-hidden />
                              {t("portal.unlockPin")}
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="quiet">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
      {resetting && (
        <AskDelete
          title={t("portal.resetAllStudentPins")}
          body={t("portal.resetEffect", { count: active.length })}
          action={t("portal.resetAllPins")}
          onConfirm={() =>
            issue(active.map(({ id }) => id)).then((result) => {
              notify(issued(result));
              reload();
            })
          }
          onClose={() => setResetting(false)}
        />
      )}
    </section>
  );
}

/** Printed, cut and handed out. The PIN is gone once this closes. */
export function PinCards({ cards, classroom, code, onClose }: { cards: Card[]; classroom: Classroom; code: string; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <section className="pin-cards" aria-labelledby="pin-cards">
      <div className="portal-head no-print">
        <div>
          <h2 id="pin-cards">{t("portal.pinCardCount", { count: cards.length })}</h2>
          <p className="quiet">{t("portal.pinsShownOnce")}</p>
        </div>
        <div className="button-row">
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <PrinterIcon size={17} aria-hidden />
            {t("portal.printPinCards")}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            {t("portal.close")}
          </button>
        </div>
      </div>
      <div className="pin-cards-grid">
        {cards.map((card) => (
          <article key={card.studentId} className="pin-card">
            <header>
              <span>
                {classroom.name} · No. {card.rollNumber}
              </span>
              <span>
                {t("portal.code")} {showCode(code)}
              </span>
            </header>
            <div>
              <div className="pin-card-info">
                <strong>{card.name}</strong>
                <p>
                  <span>{t("portal.privatePin")}</span>
                  <strong>{card.pin}</strong>
                </p>
                <small>{t("portal.openAddress", { path: roomPath(code) })}</small>
              </div>
              <QrCode value={roomUrl(code)} label={t("portal.qrForStudent", { code: showCode(code), name: card.name })} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
