import { useI18n } from "@imajilearn/ui";
import { EyeIcon, EyeOffIcon, KeyRoundIcon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Worksheet } from "./worksheet";

export type PrintMode = "all" | "student" | "key";

/** How the two halves of a worksheet are shown: the sheet for children, and the key for the teacher. */
export type SheetView = {
  worksheet: Worksheet;
  /** The projector shows one half at a time. */
  projected?: "student" | "key";
  print: PrintMode;
  keyShown: boolean;
  onToggleKey: () => void;
};

type Props = SheetView & { className?: string; warning?: ReactNode; student: ReactNode; teacher: ReactNode; note: string; hide: string; show: string; Icon?: LucideIcon };

export function Sheets({ projected, print, keyShown, onToggleKey, className = "", warning, student, teacher, note, hide, show, Icon = KeyRoundIcon }: Props) {
  const only = print === "student" ? " lkpd-print-student-only" : print === "key" ? " lkpd-print-key-only" : "";
  return (
    <div className={`lkpd-print-root ${className}${only}`}>
      {!projected && warning}
      {projected !== "key" && student}
      {!projected && (
        <div className="lkpd-answer-toggle-bar lkpd-no-print">
          <span className="lkpd-save-badge">
            <Icon size={16} aria-hidden /> {note}
          </span>
          <button type="button" className="btn" aria-pressed={keyShown} onClick={onToggleKey}>
            {keyShown ? <EyeOffIcon size={18} aria-hidden /> : <EyeIcon size={18} aria-hidden />}
            {keyShown ? hide : show}
          </button>
        </div>
      )}
      {projected !== "student" && <div className={`lkpd-answer-sheet${!projected && !keyShown ? " is-screen-hidden" : ""}`}>{teacher}</div>}
    </div>
  );
}

export const placeOf = ({ subject, grade }: Worksheet) => `${subject.trim() || "Umum"} · Kelas ${grade}`;

export function StudentSheet({ worksheet, label, kind, children }: { worksheet: Worksheet; label: string; kind: string; children: ReactNode }) {
  return (
    <article className="lkpd-sheet lkpd-student-sheet" aria-label={label}>
      <header className="lkpd-sheet-header">
        <div className="lkpd-sheet-kicker">
          <span>LKPD · {kind}</span>
          <span>{placeOf(worksheet)}</span>
        </div>
        <h2>{worksheet.title}</h2>
        <Identity className="lkpd-student-identity" />
      </header>
      {worksheet.body.instruction && <p className="lkpd-instruction">{worksheet.body.instruction}</p>}
      {children}
    </article>
  );
}

export function Identity({ className }: { className: string }) {
  return (
    <div className={className}>
      <span>
        Nama: <span className="lkpd-fill-line" />
      </span>
      <span>
        Tanggal: <span className="lkpd-fill-line short" />
      </span>
    </div>
  );
}

export function KeySheet({ worksheet, label, kicker, className = "", children }: { worksheet: Worksheet; label: string; kicker: string; className?: string; children: ReactNode }) {
  return (
    <article className={`lkpd-sheet ${className}`} aria-label={label}>
      <header className="lkpd-sheet-header">
        <div className="lkpd-sheet-kicker">
          <span>{kicker}</span>
          <span>{placeOf(worksheet)}</span>
        </div>
        <h3>{worksheet.title}</h3>
      </header>
      {children}
    </article>
  );
}

export function useKeyTexts() {
  const { t } = useI18n();
  return { hide: t("studio.hideAnswerKey"), show: t("studio.showAnswerKey") };
}
