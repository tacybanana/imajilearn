"use client";

import type { ApiError, Schemas } from "@imajilearn/api-client";
import { api, call } from "@imajilearn/api-client";
import { dayIn, useAccount, useErrorText, useI18n } from "@imajilearn/ui";
import { BookOpenCheckIcon, DoorOpenIcon, NotebookPenIcon, RefreshCwIcon, ShuffleIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { Semester } from "./term";

/** Today where the teacher lives, which decides which day a mark or a lesson belongs to. */
export const useToday = () => dayIn(useAccount().me.timezone);

export const loadClassrooms = () => call(api.GET("/api/v1/classrooms")).then(({ items }) => items);
export const loadSubjects = () => call(api.GET("/api/v1/subjects")).then(({ items }) => items);

export const classYear = ({ academicYear }: Pick<Schemas["Classroom"], "academicYear">) => `${academicYear}/${academicYear + 1}`;

const sections = [
  { href: "/kelas", label: "class.classesStudentRosters", Icon: UsersIcon },
  { href: "/nilai", label: "class.gradebook", Icon: BookOpenCheckIcon },
  { href: "/ruang-kelas", label: "class.classroom", Icon: DoorOpenIcon },
  { href: "/jurnal", label: "class.teachingJournal", Icon: NotebookPenIcon },
  { href: "/toolkit", label: "class.toolkit", Icon: ShuffleIcon },
];

type PageProps = { title: string; actions?: ReactNode; classroomId?: string; semester?: Semester; children: ReactNode };

/** Heading and section links of the class area. The links keep the class that is open. */
export function ClassPage({ title, actions, classroomId, semester, children }: PageProps) {
  const { t } = useI18n();
  const pathname = usePathname();
  const query = (href: string) => {
    const keep = new URLSearchParams();
    if (classroomId) keep.set("kelas", classroomId);
    if (semester && href === "/nilai") keep.set("semester", String(semester));
    return keep.size ? `${href}?${keep}` : href;
  };
  return (
    <div className="classwork">
      <div className="page-head">
        <h1>{title}</h1>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
      <nav className="subnav" aria-label={t("class.classAndGradeNavigation")}>
        {sections.map(({ href, label, Icon }) => {
          const active = pathname === href;
          return (
            <Link key={href} href={query(href)} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
              <Icon size={18} aria-hidden />
              <span>{t(label)}</span>
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}

export function Problem({ error, retry }: { error: ApiError; retry: () => void }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  return (
    <div className="banner" role="alert">
      <span>{errorText(error)}</span>
      <button type="button" className="btn" onClick={retry}>
        <RefreshCwIcon size={16} aria-hidden />
        {t("class.reload")}
      </button>
    </div>
  );
}

export const SemesterOptions = () => {
  const { t } = useI18n();
  return (
    <>
      <option value="1">{t("class.semester1Odd")}</option>
      <option value="2">{t("class.semester2Even")}</option>
    </>
  );
};
