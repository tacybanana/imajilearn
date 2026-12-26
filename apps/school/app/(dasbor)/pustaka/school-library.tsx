"use client";

import { SharedLibrary } from "@imajilearn/ui/review";
import { Letterhead } from "../dokumen/letterhead";
import { useSchool } from "../school-frame";

export function SchoolLibrary() {
  const { school } = useSchool();
  return <SharedLibrary school={school} letterhead={<Letterhead fallback={<strong>{school.name}</strong>} />} />;
}
