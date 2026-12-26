"use client";

import type { Schemas } from "@imajilearn/api-client";
import { Ready } from "@imajilearn/ui";
import type { ReactNode } from "react";
import { useMySchool } from "./my-school";

/** For pages about the school of this teacher. */
export function SchoolOnly({ children }: { children: (school: Schemas["School"]) => ReactNode }) {
  const state = useMySchool();
  return <Ready state={state}>{(school) => (school ? children(school) : <p className="state">Akun ini belum bergabung dengan sekolah.</p>)}</Ready>;
}
