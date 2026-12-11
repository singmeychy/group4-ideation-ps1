import { useEffect, useId, useState } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import Icon, { type IconName } from "./Icon";
import { cn } from "../lib/cn";

/* ------------------------------------------------------------------ Card */

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-surface border border-line rounded-card shadow-soft",
        className
      )}
    >
      {children}
    </div>
  );
}

/* ----------------------------------------------------------- SectionTitle */

export function SectionTitle({
  children,
  hint,
}: {
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 mb-2">
      <h3 className="text-[13px] font-medium text-ink-3">
        {children}
      </h3>
      {hint && <span className="text-[11px] text-ink-4">{hint}</span>}
    </div>
  );
}

/* ------------------------------------------------------------------ Badge */

type Tone = "brand" | "warn" | "info" | "danger" | "muted";

const badgeTones: Record<Tone, string> = {
  brand: "bg-brand-soft text-brand-dark",
  warn: "bg-warn-soft text-warn",
  info: "bg-info-soft text-info",
  danger: "bg-danger-soft text-danger",
  muted: "bg-muted-soft text-ink-3",
};

export function Badge({
  children,
  tone = "muted",
  icon,
}: {
  children: ReactNode;
  tone?: Tone;
  icon?: IconName;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[12px] font-medium whitespace-nowrap",
        badgeTones[tone]
      )}
    >
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

/* ----------------------------------------------------------------- Button */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "onBrand";

const variants: Record<Variant, string> = {
  primary:
    "bg-brand text-white hover:bg-brand-dark disabled:bg-[#d7ddda] disabled:text-ink-4",
  secondary:
    "bg-surface text-ink border border-line hover:border-ink-4 disabled:text-ink-4 disabled:hover:border-line",
  ghost: "text-brand-dark hover:bg-brand-soft disabled:text-ink-4",
  danger:
    "bg-danger-soft text-danger border border-danger-line hover:bg-danger hover:border-danger hover:text-white disabled:bg-muted-soft disabled:border-line disabled:text-ink-4",
  // For use on a brand-coloured surface, where primary would disappear.
  onBrand: "bg-white text-brand-dark hover:bg-white/90 disabled:bg-white/50",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: IconName;
  iconRight?: IconName;
  block?: boolean;
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "primary",
  icon,
  iconRight,
  block,
  size = "md",
  className,
  children,
  ...rest
}: ButtonProps) {
  const sizes = {
    sm: "h-9 px-3 text-[13px] rounded-lg",
    md: "h-11 px-4 text-sm rounded-[10px]",
    lg: "h-12 px-5 text-[15px] rounded-[10px]",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium transition-colors active:scale-[0.99]",
        sizes[size],
        variants[variant],
        block && "w-full",
        className
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={16} />}
      {children}
      {iconRight && <Icon name={iconRight} size={16} />}
    </button>
  );
}

/* --------------------------------------------------------------- DataPoint */

export function DataPoint({
  icon,
  label,
  value,
  loading,
  className,
}: {
  icon?: IconName;
  label: string;
  value: ReactNode;
  loading?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-4">
        {icon && <Icon name={icon} size={12} />}
        {label}
      </p>
      {loading ? (
        <div className="mt-1.5 h-4 w-3/4 rounded bg-muted-soft" />
      ) : (
        <p className="mt-0.5 text-sm text-ink leading-snug break-words">{value}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------- Meter */

export function Meter({ value, className }: { value: number; className?: string }) {
  return (
    <div
      className={cn("h-1.5 w-full rounded-full bg-muted-soft overflow-hidden", className)}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-brand transition-[width] duration-500"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- Fields */

export function FieldLabel({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-medium text-ink-4">
          {label}
        </span>
        {hint && <span className="text-[11px] text-ink-4">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

/* --------------------------------------------------------------- AiLabel
 * Everything the AI wrote carries this, so nobody mistakes a draft for a
 * decision or a fact.
 */

export function AiLabel() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-ink-3">
      <AiSpark />
      Generated by AI
    </span>
  );
}

/** A four-point spark, the mark used for anything the AI wrote. */
export function AiSpark({ size = 13 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <defs>
        <linearGradient id={id} x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4285f4" />
          <stop offset="1" stopColor="#9b72cb" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id})`}
        d="M12 2c.6 5.4 4.6 9.4 10 10-5.4.6-9.4 4.6-10 10-.6-5.4-4.6-9.4-10-10 5.4-.6 9.4-4.6 10-10z"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------- Stat */

export function Stat({
  icon,
  label,
  value,
  note,
  className,
}: {
  icon?: IconName;
  label: string;
  value: ReactNode;
  note?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("p-3.5", className)}>
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-4">
        {icon && <Icon name={icon} size={13} />}
        {label}
      </p>
      <p className="tnum mt-1 text-2xl font-medium text-ink">{value}</p>
      {note && <p className="mt-0.5 text-[11px] text-ink-4">{note}</p>}
    </Card>
  );
}

/* ------------------------------------------------------------ ScreenHeader */

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface/95 px-3 py-2.5 backdrop-blur">
      {onBack && (
        <button
          onClick={onBack}
          aria-label="Back"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-muted-soft"
        >
          <Icon name="arrow-left" size={20} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[15px] font-medium leading-tight text-ink">{title}</h2>
        {subtitle && <p className="truncate text-[11px] text-ink-3">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

/* ------------------------------------------------------------- EmptyState */

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-muted-soft text-ink-4">
        <Icon name={icon} size={22} />
      </div>
      <p className="mt-3 text-sm font-medium text-ink-2">{title}</p>
      {children && <p className="mt-1 max-w-[16rem] text-xs text-ink-4">{children}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ Drawer
 * The review panel slides in over the queue rather than sitting beside it,
 * so the list gets the full width and only one thing asks for attention.
 */

export function Drawer({
  open,
  onClose,
  label,
  header,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Accessible name — the proposal being reviewed. */
  label: string;
  /** Pinned above the scrolling body: stepper and close. */
  header?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    // The list behind must not scroll under the panel.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="animate-fade absolute inset-0 bg-ink/25 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="animate-slide-in relative flex h-full w-full min-w-0 flex-col border-l border-line bg-canvas shadow-2xl sm:max-w-[576px]"
      >
        {header && (
          <div className="flex shrink-0 items-center gap-2 border-b border-line bg-surface px-3 py-2.5">
            {header}
            <button
              onClick={onClose}
              aria-label="Close"
              className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-3 transition-colors hover:bg-muted-soft"
            >
              <Icon name="x" size={17} />
            </button>
          </div>
        )}
        {children}
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------- Collapsible
 * Detail a reviewer only wants when they disagree with the headline — folded
 * to one line each so the decision stays on the first screen.
 */

export function Collapsible({
  title,
  hint,
  icon,
  defaultOpen = false,
  children,
}: {
  title: string;
  /** A count or short status, shown on the closed row. */
  hint?: string;
  icon?: IconName;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card className="overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3.5 py-3 text-left transition-colors hover:bg-muted-soft/40"
      >
        {icon && <Icon name={icon} size={15} className="shrink-0 text-ink-4" />}
        <span className="text-[13px] font-medium text-ink">{title}</span>
        {hint && (
          <span className="tnum text-[12px] text-ink-4">
            {hint}
          </span>
        )}
        <Icon
          name={open ? "chevron-up" : "chevron-down"}
          size={16}
          className="ml-auto shrink-0 text-ink-4"
        />
      </button>
      {open && <div className="border-t border-line p-3.5">{children}</div>}
    </Card>
  );
}

/* ------------------------------------------------------------------ Avatar
 * Nobody in this prototype has uploaded a photo, so the picture is built
 * from the name: initials on a colour picked from the name itself, which
 * stays the same for that person everywhere they appear.
 */

const avatarTones = [
  "bg-brand-soft text-brand-dark",
  "bg-info-soft text-info",
  "bg-warn-soft text-warn",
  "bg-[#f1eafc] text-[#7347b8]",
  "bg-danger-soft text-danger",
];

/** "Campus Career Fair" → "CC", "northbridge" → "NO". */
function initials(name: string): string {
  const words = name.trim().split(/[\s.@_-]+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

function toneFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return avatarTones[hash % avatarTones.length]!;
}

export function Avatar({
  name,
  icon,
  src,
  srcClassName,
  srcWidth = 0.62,
  tone,
  size = 40,
  className,
}: {
  /** Whose picture this is — drives both the initials and the colour. */
  name: string;
  /** Use a symbol instead of initials, for a team rather than a person. */
  icon?: IconName;
  /** A logo to show instead of initials. Wins over icon. */
  src?: string;
  /** Extra classes for the logo, e.g. `brightness-0 invert` to whiten it. */
  srcClassName?: string;
  /** How much of the circle's width the logo spans. */
  srcWidth?: number;
  /** Overrides the colour picked from the name. */
  tone?: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      title={name}
      style={{ width: size, height: size }}
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-medium",
        tone ?? toneFor(name),
        className
      )}
    >
      {src ? (
        <img
          src={src}
          alt=""
          style={{ width: Math.round(size * srcWidth) }}
          className={cn("h-auto", srcClassName)}
        />
      ) : icon ? (
        <Icon name={icon} size={Math.round(size * 0.45)} />
      ) : (
        <span style={{ fontSize: Math.round(size * 0.36) }}>{initials(name)}</span>
      )}
    </span>
  );
}
