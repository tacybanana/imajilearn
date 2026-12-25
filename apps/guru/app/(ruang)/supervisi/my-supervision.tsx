"use client";

import { Supervision } from "@imajilearn/ui/review";
import { SchoolOnly } from "../../classwork/school-only";

export const MySupervision = () => <SchoolOnly>{(school) => <Supervision school={school} />}</SchoolOnly>;
