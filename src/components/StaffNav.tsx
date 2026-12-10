import Icon, { type IconName } from "./Icon";
import { cn } from "../lib/cn";

export type StaffSection =
  | "overview"
  | "proposals"
  | "approvals"
  | "agreements"
  | "messages"
  | "budget"
  | "model";

const items: { id: StaffSection; label: string; icon: IconName }[] = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "proposals", label: "Proposals", icon: "clipboard" },
  { id: "approvals", label: "Approvals", icon: "shield" },
  { id: "agreements", label: "Agreements", icon: "file" },
  { id: "messages", label: "Messages", icon: "chat" },
  { id: "budget", label: "Budget", icon: "wallet" },
  { id: "model", label: "Value model", icon: "sparkle" },
];

interface Props {
  section: StaffSection;
  onChange: (section: StaffSection) => void;
  counts?: Partial<Record<StaffSection, number>>;
}

/**
 * Feature rail for the Grab team dashboard: a horizontal bar on a phone,
 * an icon rail on a tablet, and a labelled sidebar on a desktop.
 */
export default function StaffNav({ section, onChange, counts }: Props) {
  return (
    <nav
      aria-label="Dashboard sections"
      className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-surface p-2 sm:w-[76px] sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r sm:p-3 lg:w-[216px]"
    >
      <p className="hidden px-2.5 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wide text-ink-4 lg:block">
        Partnership team
      </p>

      {items.map((item) => {
        const active = item.id === section;
        const count = counts?.[item.id];
        return (
          <button
            key={item.id}
            onClick={() => onChange(item.id)}
            title={item.label}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-[13px] font-medium transition-colors",
              "sm:justify-center lg:justify-start",
              active
                ? "bg-brand-soft text-brand-dark"
                : "text-ink-2 hover:bg-canvas hover:text-ink"
            )}
          >
            <span className="relative shrink-0">
              <Icon name={item.icon} size={18} />
              {!!count && (
                <span className="tnum absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] font-bold text-white lg:hidden">
                  {count}
                </span>
              )}
            </span>
            <span className={cn("sm:hidden lg:inline", active && "font-semibold")}>
              {item.label}
            </span>
            {!!count && (
              <span className="tnum ml-auto hidden rounded-full bg-surface px-1.5 text-[10px] font-semibold text-ink-3 lg:inline">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
