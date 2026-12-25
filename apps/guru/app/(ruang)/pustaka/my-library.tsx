"use client";

import { SharedLibrary } from "@imajilearn/ui/review";
import { SchoolOnly } from "../../classwork/school-only";

export const MyLibrary = () => <SchoolOnly>{(school) => <SharedLibrary school={school} />}</SchoolOnly>;
