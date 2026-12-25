"use client";

import { ApiError, api, call } from "@imajilearn/api-client";
import { Ready, useLoad } from "@imajilearn/ui";
import { lessonTime, termLabel } from "@imajilearn/ui/official";
import Link from "next/link";
import { useEffect } from "react";

/** Resolves to null for anyone who does not teach at a school. */
async function loadTimetable() {
  try {
    if ((await call(api.GET("/api/v1/school"))).role !== "TEACHER") return null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
  return call(api.GET("/api/v1/school/timetable"));
}

export function SchoolTimetable() {
  const state = useLoad("school timetable", loadTimetable);
  const { reload } = state;
  useEffect(() => {
    const timer = setInterval(reload, 30_000);
    window.addEventListener("focus", reload);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);
  if (state.data === null) return null;
  return (
    <section className="panel" aria-label="Jadwal resmi sekolah">
      <h2>Jadwal resmi sekolah</h2>
      <Ready state={state}>
        {(timetable) =>
          timetable && (
            <>
              <p>{termLabel(timetable)}</p>
              {timetable.lessons.length === 0 ? (
                <p>Belum ada jadwal yang ditugaskan.</p>
              ) : (
                <ul className="panel-list">
                  {timetable.lessons.map((lesson) => (
                    <li key={`${lesson.classId} ${lesson.weekday} ${lesson.start}`}>
                      <span>
                        <strong>
                          {lesson.subject} · {lesson.className}
                        </strong>
                        <br />
                        {lessonTime(lesson)}
                        {lesson.room && ` · ${lesson.room}`}
                      </span>
                      <Link className="btn" href={`/kelas/presensi-resmi?kelas=${lesson.classId}`}>
                        Presensi {lesson.className}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        }
      </Ready>
    </section>
  );
}
