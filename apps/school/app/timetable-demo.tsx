"use client";

import { WarningCircleIcon } from "@phosphor-icons/react";
import { useState } from "react";

const days = ["Sen", "Sel", "Rab", "Kam", "Jum"];
const hours = ["07.15", "08.25", "10.00", "11.10"];
const teachers = ["Bu Ratna", "Pak Yusuf", "Bu Lestari"] as const;
type Lesson = { subject: string; teacher: (typeof teachers)[number] };

const m = (subject: string, teacher: Lesson["teacher"]): Lesson => ({ subject, teacher });
const lessons: Lesson[][] = [
  [m("Matematika", "Bu Ratna"), m("IPAS", "Pak Yusuf"), m("Bahasa Indonesia", "Bu Ratna"), m("PJOK", "Bu Lestari"), m("Pancasila", "Bu Ratna")],
  [m("Bahasa Indonesia", "Bu Ratna"), m("Matematika", "Bu Ratna"), m("IPAS", "Pak Yusuf"), m("Matematika", "Bu Ratna"), m("Seni Rupa", "Bu Lestari")],
  [m("IPAS", "Pak Yusuf"), m("Seni Rupa", "Bu Lestari"), m("Matematika", "Bu Ratna"), m("Bahasa Indonesia", "Bu Ratna"), m("IPAS", "Pak Yusuf")],
  [m("PJOK", "Bu Lestari"), m("Pancasila", "Bu Ratna"), m("Bahasa Inggris", "Pak Yusuf"), m("IPAS", "Pak Yusuf"), m("Bahasa Inggris", "Pak Yusuf")],
];

/** Pak Yusuf also teaches class 4A at this hour, which is the clash the demo shows. */
const clash = { hour: 2, day: 0, teacher: "Pak Yusuf" };

export function TimetableDemo() {
  const [teacher, setTeacher] = useState<Lesson["teacher"]>("Pak Yusuf");
  return (
    <figure className="demo" aria-label="Contoh jadwal kelas 5A">
      <figcaption>
        <strong>Jadwal kelas 5A</strong>
        <span className="badge">Data contoh</span>
      </figcaption>
      <div className="demo-teachers" role="group" aria-label="Sorot guru">
        {teachers.map((name) => (
          <button key={name} type="button" aria-pressed={name === teacher} onClick={() => setTeacher(name)}>
            {name}
          </button>
        ))}
      </div>
      <table>
        <thead>
          <tr>
            <td />
            {days.map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lessons.map((row, hour) => (
            <tr key={hours[hour]}>
              <th scope="row">{hours[hour]}</th>
              {row.map((lesson, index) => {
                const clashing = teacher === clash.teacher && hour === clash.hour && index === clash.day;
                return (
                  <td key={days[index]} data-state={clashing ? "clash" : lesson.teacher === teacher ? "on" : undefined}>
                    {lesson.subject}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="demo-note" data-show={teacher === clash.teacher || undefined} aria-live="polite">
        {teacher === clash.teacher && (
          <>
            <WarningCircleIcon size={20} aria-hidden /> Senin 10.00: Pak Yusuf juga mengajar kelas 4A.
          </>
        )}
      </p>
    </figure>
  );
}
