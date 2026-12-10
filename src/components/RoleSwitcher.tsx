import Icon from "./Icon";
import grabLogo from "../assets/grab-logo.svg";
import { cn } from "../lib/cn";
import { roleViews, type Role } from "../lib/roles";

interface Props {
  role: Role;
  onChange: (role: Role) => void;
}

export default function RoleSwitcher({ role, onChange }: Props) {
  return (
    <header className="shrink-0 border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* The wordmark reads as "Grab", so the name beside it finishes it. */}
          <img
            src={grabLogo}
            alt="Grab"
            className="h-[17px] w-auto shrink-0 sm:h-[19px]"
          />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[13px] font-bold text-ink sm:text-sm">
              Event Partner Portal
            </p>
            {/* Decoration, and the first thing a narrow screen can spare. */}
            <p className="hidden text-[11px] text-ink-3 sm:block">
              Interactive prototype
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Switch demo role"
          className="ml-auto flex shrink-0 items-center gap-1 rounded-xl bg-canvas p-1"
        >
          {roleViews.map((r) => {
            const selected = r.id === role;
            return (
              <button
                key={r.id}
                role="tab"
                aria-selected={selected}
                onClick={() => onChange(r.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors sm:px-3 sm:py-2 sm:text-[13px]",
                  selected
                    ? "bg-surface text-brand-dark shadow-soft"
                    : "text-ink-3 hover:text-ink"
                )}
              >
                <Icon name={r.icon} size={14} className="shrink-0" />
                <span className="sm:hidden">{r.short}</span>
                <span className="hidden sm:inline">{r.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
