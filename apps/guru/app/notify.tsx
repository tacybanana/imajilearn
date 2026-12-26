"use client";

import { Confirm, Toast, useI18n } from "@imajilearn/ui";
import { createContext, use, useCallback, useState, type ComponentProps, type ReactNode } from "react";
import { Mascot } from "./mascot";

type Tone = "success" | "delete" | "error";
type Notify = (text: string, tone?: Tone) => void;

const NotifyContext = createContext<Notify>(() => {});
export const useNotify = () => use(NotifyContext);

const art: Record<Tone, ReactNode> = {
  success: <Mascot kind="book" />,
  delete: <Mascot kind="eraser" />,
  error: <Mascot kind="correction" mood="think" />,
};

/** One toast at a time. The newest replaces the one on screen. */
export function NotifyProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; text: string; tone: Tone }>();
  const notify = useCallback<Notify>((text, tone = "success") => setToast((last) => ({ id: (last?.id ?? 0) + 1, text, tone })), []);
  return (
    <NotifyContext value={notify}>
      {children}
      {toast && (
        <Toast key={toast.id} tone={toast.tone} art={art[toast.tone]} onDone={() => setToast(undefined)}>
          {toast.text}
        </Toast>
      )}
    </NotifyContext>
  );
}

/** Asks before something is removed. */
export function AskDelete(props: Omit<ComponentProps<typeof Confirm>, "art" | "pending">) {
  const { t } = useI18n();
  return <Confirm {...props} art={<Mascot kind="eraser" mood="think" />} pending={t("deleting")} />;
}
