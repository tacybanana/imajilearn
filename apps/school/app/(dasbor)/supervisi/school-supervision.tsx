"use client";

import { Supervision } from "@imajilearn/ui/review";
import { Letterhead } from "../dokumen/letterhead";
import { useSchool } from "../school-frame";

export function SchoolSupervision() {
  const { school } = useSchool();
  return <Supervision school={school} letterhead={<Letterhead fallback={<strong>{school.name}</strong>} />} />;
}
