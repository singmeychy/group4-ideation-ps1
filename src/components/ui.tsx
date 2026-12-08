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
  hint?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 mb-2">
      <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-3">
        {children}
      </h3>
      {hint && <span className="text-[11px] text-ink-4">{hint}</span>}
    </div>
  );
}

/* ------------------------------------------------------------------ Badge */

type Tone = "brand" | "warn" | "info" | "muted";

const badgeTones: Record<Tone, string> = {
  brand: "bg-brand-soft text-brand-dark",
  warn: "bg-warn-soft text-warn",
  info: "bg-info-soft text-info",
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
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap",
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
    "bg-surface text-ink-2 border border-line hover:border-[#e0a3a3] hover:text-[#b43b3b] disabled:text-ink-4",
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
    md: "h-11 px-4 text-sm rounded-xl",
    lg: "h-12 px-5 text-[15px] rounded-xl",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold transition-colors active:scale-[0.99]",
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
      <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-ink-4">
        {icon && <Icon name={icon} size={12} />}
        {label}
      </p>
      {loading ? (
        <div className="mt-1.5 h-4 w-3/4 rounded bg-muted-soft animate-pulse" />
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

/* --------------------------------------------------------------- ScoreRing */

export function ScoreRing({
  value,
  label,
  size = 92,
}: {
  value: number;
  label?: string;
  size?: number;
}) {
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-muted-soft)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.max(0, Math.min(100, value))) / 100}
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(.22,1,.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum text-2xl font-bold leading-none text-ink">{value}</span>
        {label && (
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-ink-4">
            {label}
          </span>
        )}
      </div>
    </div>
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
        <h2 className="truncate text-[15px] font-bold leading-tight text-ink">{title}</h2>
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
      <p className="mt-3 text-sm font-semibold text-ink-2">{title}</p>
      {children && <p className="mt-1 max-w-[16rem] text-xs text-ink-4">{children}</p>}
    </div>
  );
}
