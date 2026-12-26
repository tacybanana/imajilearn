"use client";

import type { ApiError } from "@imajilearn/api-client";
import { useId, useLayoutEffect, useRef, useState, type ComponentProps, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { useAction } from "./hooks";
import { useI18n } from "./i18n";
import { Icon } from "./icons";
import { ErrorNotice } from "./states";

type FieldProps = { label: ReactNode; error?: string; hint?: ReactNode };

function FieldFrame({ id, label, error, hint, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p className="field-error" id={`${id}-note`}>
          {error}
        </p>
      ) : (
        hint && (
          <p className="field-hint" id={`${id}-note`}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}

const described = (id: string, { error, hint }: Omit<FieldProps, "label">) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error || hint ? `${id}-note` : undefined,
});

export function TextField({ label, error, hint, ...input }: FieldProps & ComponentProps<"input">) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} error={error} hint={hint}>
      <input className="input" {...input} {...described(id, { error, hint })} />
    </FieldFrame>
  );
}

export function TextArea({ label, error, hint, ...input }: FieldProps & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} error={error} hint={hint}>
      <textarea className="input" rows={4} {...input} {...described(id, { error, hint })} />
    </FieldFrame>
  );
}

export function SelectField({ label, error, hint, children, ...input }: FieldProps & ComponentProps<"select">) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} error={error} hint={hint}>
      <select className="input" {...input} {...described(id, { error, hint })}>
        {children}
      </select>
    </FieldFrame>
  );
}

export function PasswordField({ label, error, hint, ...input }: FieldProps & ComponentProps<"input">) {
  const id = useId();
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [long, setLong] = useState(false);
  const creating = input.autoComplete === "new-password";
  const rule = creating && (
    <span className="password-rule" data-valid={long || undefined}>
      <span>
        <Icon name="check" size={13} />
      </span>
      {t(long ? "auth.passwordValid" : "auth.passwordMin")}
    </span>
  );
  const note = { error, hint: hint ?? rule };
  return (
    <FieldFrame id={id} label={label} {...note}>
      <span className="input-group">
        <input
          className="input"
          maxLength={128}
          minLength={creating ? 8 : undefined}
          onChange={creating ? (event) => setLong(event.target.value.length >= 8) : undefined}
          {...input}
          {...described(id, note)}
          type={visible ? "text" : "password"}
        />
        <button type="button" className="icon-btn" aria-label={t(visible ? "auth.hidePassword" : "auth.showPassword")} onClick={() => setVisible(!visible)}>
          <Icon name={visible ? "eyeOff" : "eye"} size={22} />
        </button>
      </span>
    </FieldFrame>
  );
}

export function SearchField({ label, ...input }: { label: string } & ComponentProps<"input">) {
  return (
    <span className="search">
      <Icon name="search" size={18} />
      <input className="input" type="search" aria-label={label} placeholder={label} {...input} />
    </span>
  );
}

export function FormError({ error }: { error?: ApiError }) {
  if (!error || Object.keys(error.fields).length > 0) return null;
  return <ErrorNotice error={error} />;
}

type FormProps = {
  onSubmit: (data: FormData) => Promise<unknown>;
  children: (state: { busy: boolean; error?: ApiError; field: (name: string) => string | undefined }) => ReactNode;
  className?: string;
};

/** A form that blocks double submits and hands field errors to its inputs. */
export function Form({ onSubmit, children, className = "form" }: FormProps) {
  const { run, busy, error } = useAction();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(() => onSubmit(data));
  };
  return (
    // Before the page is interactive the browser submits by itself. POST keeps a password out of the address bar then.
    <form method="post" className={className} onSubmit={submit} aria-busy={busy}>
      {children({ busy, error, field: (name) => error?.fields[name] })}
      <FormError error={error} />
    </form>
  );
}

export const text = (data: FormData, name: string) => String(data.get(name) ?? "").trim();

type DialogProps = {
  title: string;
  onClose: () => void;
  /** Runs at once, while onClose waits for the closing animation. */
  onClosing?: () => void;
  children: ReactNode;
  wide?: boolean;
  className?: string;
  art?: ReactNode;
  /** Follows the title inside the header. */ intro?: ReactNode;
  locked?: boolean;
};

/**
 * Modal built on the native dialog element. Escape, the backdrop, the close button and Dismiss all close the element first,
 * and onClose runs once it has faded out. A locked dialog waits for the request it is sending.
 */
export function Dialog({ title, onClose, onClosing, children, wide, className = "", art, intro, locked }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { t } = useI18n();
  // A layout effect cleans up while the element is still in the page, so the browser can give focus back.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // React focuses autoFocus elements before the dialog opens, and the browser would then pick whatever comes first.
    (dialog?.querySelector<HTMLElement>("[data-autofocus]") ?? dialog?.querySelector<HTMLElement>("header > .icon-btn"))?.focus();
    return () => dialog?.close();
  }, []);
  const closed = async (dialog: HTMLDialogElement) => {
    await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
    if (dialog.isConnected && !dialog.open) onClose();
  };
  const outside = (event: MouseEvent<HTMLDialogElement>) => {
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    return event.target === event.currentTarget && (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom);
  };
  return (
    <dialog
      ref={ref}
      className={`dialog${wide ? " dialog-wide" : ""}${art ? " dialog-ask" : ""} ${className}`.trim()}
      aria-labelledby={id}
      onCancel={(event) => locked && event.preventDefault()}
      onClose={(event) => {
        onClosing?.();
        void closed(event.currentTarget);
      }}
      onClick={(event) => !locked && outside(event) && event.currentTarget.close()}
    >
      {art && (
        <div className="dialog-art" aria-hidden>
          {art}
        </div>
      )}
      <header>
        <h2 id={id}>{title}</h2>
        {intro}
        <button type="button" className="icon-btn" aria-label={t("closeDialog")} disabled={locked} onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
          <Icon name="close" />
        </button>
      </header>
      {children}
    </dialog>
  );
}

/** The Batal button of the dialog around it. */
export function Dismiss({ children, ...button }: ComponentProps<"button">) {
  const { t } = useI18n();
  return (
    <button type="button" className="btn" {...button} onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
      {children ?? t("cancel")}
    </button>
  );
}

type ConfirmProps = {
  title: string;
  body: ReactNode;
  action: string;
  pending?: string;
  danger?: boolean;
  /** Keeps the action off until the body has what it needs, such as a typed name. */
  blocked?: boolean;
  art?: ReactNode;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
};

export function Confirm({ title, body, action, pending, danger, blocked, art, onConfirm, onClose }: ConfirmProps) {
  const { run, busy, error } = useAction();
  return (
    <Dialog title={title} onClose={onClose} art={art} locked={busy}>
      <div className="dialog-body">{body}</div>
      <FormError error={error} />
      <footer>
        <Dismiss data-autofocus disabled={busy} />
        <button type="button" className={danger ? "btn btn-danger" : "btn btn-primary"} disabled={busy || blocked} onClick={() => run(onConfirm).then((ok) => ok && onClose())}>
          {busy && pending ? pending : action}
        </button>
      </footer>
    </Dialog>
  );
}
