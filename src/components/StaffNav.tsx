import Icon, { type IconName } from "./Icon";
import { cn } from "../lib/cn";

export type StaffSection =
  | "overview"
  | "proposals"
  | "approvals"
  | "agreements"
  | "messages"
  | "calculator"
  | "budget"
  | "model";

const items: { id: StaffSection; label: string; icon: IconName }[] = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "proposals", label: "Proposals", icon: "clipboard" },
  { id: "approvals", label: "Approvals", icon: "shield" },
  { id: "agreements", label: "Agreements", icon: "file" },
  { id: "messages", label: "Messages", icon: "chat" },
  { id: "calculator", label: "Offers", icon: "calculator" },
  { id: "budget", label: "Budget", icon: "wallet" },
  { id: "model", label: "Value model", icon: "chart" },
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
      className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-surface p-2 sm:w-[76px] sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r sm:p-3 lg:w-[240px]"
    >
      <p className="hidden px-2.5 pb-2 pt-1 text-[11px] font-medium text-ink-4 lg:block">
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
              "flex h-9 shrink-0 items-center gap-2.5 rounded-lg border px-2.5 text-[13px] font-medium transition-colors",
              "sm:justify-center lg:justify-start",
              active
                ? "border-line bg-canvas text-ink"
                : "border-transparent text-ink-2 hover:bg-canvas hover:text-ink"
            )}
          >
            <span className="relative shrink-0">
              <Icon name={item.icon} size={18} className={active ? "text-brand-dark" : "text-ink-3"} />
              {!!count && (
                <span className="tnum absolute -right-2 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[11px] font-medium text-white lg:hidden">
                  {count}
                </span>
              )}
            </span>
            <span className={cn("sm:hidden lg:inline", active && "font-medium")}>
              {item.label}
            </span>
            {!!count && (
              <span className="tnum ml-auto hidden text-[12px] text-ink-4 lg:inline">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
