"use client";

import type { ApiError } from "@imajilearn/api-client";
import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { useAction } from "./hooks";
import { useI18n } from "./i18n";
import { Icon } from "./icons";
import { ErrorNotice } from "./states";

type FieldProps = { label: string; error?: string; hint?: ReactNode };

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
    <form className={className} onSubmit={submit} aria-busy={busy}>
      {children({ busy, error, field: (name) => error?.fields[name] })}
      <FormError error={error} />
    </form>
  );
}

export const text = (data: FormData, name: string) => String(data.get(name) ?? "").trim();

/** Modal built on the native dialog element. It closes through onClose only, so the parent owns the open state. */
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { t } = useI18n();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // React focuses autoFocus elements before the dialog opens, so the browser would land on the close button.
    dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "dialog dialog-wide" : "dialog"}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" className="icon-btn" aria-label={t("closeDialog")} onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      {children}
    </dialog>
  );
}

type ConfirmProps = { title: string; body: ReactNode; action: string; danger?: boolean; onConfirm: () => Promise<unknown>; onClose: () => void };

export function Confirm({ title, body, action, danger, onConfirm, onClose }: ConfirmProps) {
  const { t } = useI18n();
  const { run, busy, error } = useAction();
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="dialog-body">{body}</div>
      <FormError error={error} />
      <footer>
        <button type="button" className="btn" data-autofocus onClick={onClose}>
          {t("cancel")}
        </button>
        <button type="button" className={danger ? "btn btn-danger" : "btn btn-primary"} disabled={busy} onClick={() => run(onConfirm).then((ok) => ok && onClose())}>
          {action}
        </button>
      </footer>
    </Dialog>
  );
}
