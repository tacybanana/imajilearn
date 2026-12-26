"use client";

import { createContext, use, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import type { ApiError } from "@imajilearn/api-client";
import shared from "./locales/id.json";

export type Lang = "id" | "en";
export type Messages = Record<string, string>;
type Params = Record<string, string | number>;

const storageKey = "imajilearn_lang";
const isLang = (value: unknown): value is Lang => value === "id" || value === "en";

/** Falls back to the key, so a missing text is visible in review instead of blank. */
export const translate = (messages: Messages, key: string, params: Params = {}) =>
  (messages[key] ?? key).replace(/\{(\w+)\}/g, (slot, name: string) => String(params[name] ?? slot));

const listeners = new Set<() => void>();
/** Holds the choice when the browser blocks storage. */
let unsaved: Lang | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readLang(): Lang {
  try {
    const saved = window.localStorage.getItem(storageKey);
    return unsaved ?? (isLang(saved) ? saved : "id");
  } catch {
    return unsaved ?? "id";
  }
}

function setLang(lang: Lang) {
  try {
    window.localStorage.setItem(storageKey, lang);
    unsaved = undefined;
  } catch {
    unsaved = lang;
  }
  listeners.forEach((listener) => listener());
}

type I18n = { lang: Lang; t: (key: string, params?: Params) => string };

const I18nContext = createContext<I18n>({ lang: "id", t: (key, params) => translate(shared, key, params) });

/** Apps without a provider stay in Indonesian. */
export const useI18n = () => use(I18nContext);

/** English is downloaded only when someone picks it. */
export function I18nProvider({ messages, loadEnglish, children }: { messages: Messages; loadEnglish: () => Promise<Messages>; children: ReactNode }) {
  const wanted = useSyncExternalStore(subscribe, readLang, () => "id" as const);
  const [english, setEnglish] = useState<Messages>();
  useEffect(() => {
    if (wanted !== "en" || english) return;
    let live = true;
    // Offline, the page stays in Indonesian.
    Promise.all([import("./locales/en.json"), loadEnglish()]).then(
      ([common, own]) => live && setEnglish({ ...common.default, ...own }),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [wanted, english, loadEnglish]);
  const lang = wanted === "en" && english ? "en" : "id";
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const value = useMemo(() => {
    const active = lang === "en" ? english! : { ...shared, ...messages };
    return { lang, t: (key: string, params?: Params) => translate(active, key, params) } satisfies I18n;
  }, [lang, english, messages]);
  return <I18nContext value={value}>{children}</I18nContext>;
}

/** The API answers in Indonesian. English readers get a text for the error code instead. */
export function useErrorText() {
  const { lang, t } = useI18n();
  return (error: ApiError) => {
    if (lang === "id") return error.message;
    const text = t(`error.${error.code}`);
    return text.startsWith("error.") ? t("error.UNKNOWN") : text;
  };
}

const languages = [
  ["id", "Bahasa Indonesia"],
  ["en", "English"],
] as const;

export function LanguageSwitcher({ icon, className = "" }: { icon: ReactNode; className?: string }) {
  const { lang, t } = useI18n();
  return (
    <div className={`language-switcher ${className}`} role="group" aria-label={t("language")}>
      {icon}
      {languages.map(([code, label]) => (
        <button key={code} type="button" lang={code} aria-label={label} aria-pressed={lang === code} onClick={() => setLang(code)}>
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
