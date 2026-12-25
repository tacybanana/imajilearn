"use client";

import { I18nProvider, IconContext, type IconSet } from "@imajilearn/ui";
import { CheckIcon, CircleAlertIcon, CircleCheckIcon, EyeIcon, EyeOffIcon, InfoIcon, LockKeyholeIcon, RotateCwIcon, SearchIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import messages from "../locales/id.json";
import { NotifyProvider } from "./notify";
import { MediaJobs } from "./studio/media-jobs";

const loadEnglish = () => import("../locales/en.json").then((file) => file.default);

const icons: IconSet = {
  alert: CircleAlertIcon,
  check: CheckIcon,
  close: XIcon,
  eye: EyeIcon,
  eyeOff: EyeOffIcon,
  info: InfoIcon,
  lock: LockKeyholeIcon,
  retry: RotateCwIcon,
  search: SearchIcon,
  success: CircleCheckIcon,
};

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider messages={messages} loadEnglish={loadEnglish}>
      <IconContext value={icons}>
        <NotifyProvider>
          <MediaJobs>{children}</MediaJobs>
        </NotifyProvider>
      </IconContext>
    </I18nProvider>
  );
}
