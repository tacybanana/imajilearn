"use client";

import { ArrowClockwiseIcon, CheckCircleIcon, CheckIcon, EyeIcon, EyeSlashIcon, InfoIcon, LockKeyIcon, MagnifyingGlassIcon, WarningCircleIcon, XIcon } from "@phosphor-icons/react";
import { createContext, use, type ComponentType } from "react";

type IconProps = { size?: number; "aria-hidden"?: boolean };
type IconName = "alert" | "check" | "close" | "eye" | "eyeOff" | "info" | "lock" | "retry" | "search" | "success";
export type IconSet = Record<IconName, ComponentType<IconProps>>;

const phosphor: IconSet = {
  alert: WarningCircleIcon,
  check: CheckIcon,
  close: XIcon,
  eye: EyeIcon,
  eyeOff: EyeSlashIcon,
  info: InfoIcon,
  lock: LockKeyIcon,
  retry: ArrowClockwiseIcon,
  search: MagnifyingGlassIcon,
  success: CheckCircleIcon,
};

/** Guru draws its icons with Lucide and School with Phosphor, so shared components ask for an icon by meaning. */
export const IconContext = createContext<IconSet>(phosphor);

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const Glyph = use(IconContext)[name];
  return <Glyph size={size} aria-hidden />;
}
