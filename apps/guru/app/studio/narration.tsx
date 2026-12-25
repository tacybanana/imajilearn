"use client";

import { useI18n } from "@imajilearn/ui";
import { Volume2Icon, VolumeXIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Reads text aloud with an Indonesian voice of the device. The problem is the key of a text. */
export function useNarration(title: string, paragraphs: string[], unsupported = "studio.readingSpeechUnsupported") {
  const current = useRef<SpeechSynthesisUtterance>(undefined);
  const [speaking, setSpeaking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const stop = () => {
    if (!current.current) return;
    current.current = undefined;
    window.speechSynthesis.cancel();
  };
  useEffect(() => stop, []);
  const toggle = () => {
    setProblem(undefined);
    if (current.current) {
      stop();
      return setSpeaking(false);
    }
    if (!("speechSynthesis" in window)) return setProblem(unsupported);
    const utterance = new SpeechSynthesisUtterance([title, ...paragraphs].map((line) => (/[.!?…]$/.test(line) ? line : `${line}.`)).join("\n\n"));
    utterance.lang = "id-ID";
    utterance.voice = window.speechSynthesis.getVoices().find((voice) => /^id\b/i.test(voice.lang)) ?? null;
    const finish = (failed: boolean) => {
      // A voice that was stopped reports back late, when another section may already be speaking.
      if (current.current !== utterance) return;
      current.current = undefined;
      setSpeaking(false);
      if (failed) setProblem("studio.narrationFailed");
    };
    utterance.onend = () => finish(false);
    utterance.onerror = () => finish(true);
    current.current = utterance;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };
  return { speaking, problem, toggle };
}

type Props = { title: string; paragraphs: string[]; label?: string; unsupported?: string };

export function Narration({ title, paragraphs, label = "studio.readSectionAloud", unsupported }: Props) {
  const { t } = useI18n();
  const { speaking, problem, toggle } = useNarration(title, paragraphs, unsupported);
  const Icon = speaking ? VolumeXIcon : Volume2Icon;
  return (
    <div className="material-narration">
      <button type="button" className="btn" onClick={toggle}>
        <Icon size={18} aria-hidden />
        {t(speaking ? "studio.stopNarration" : label)}
      </button>
      {problem && (
        <p className="field-error" role="alert">
          {t(problem)}
        </p>
      )}
    </div>
  );
}
