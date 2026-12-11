import Icon, { type IconName } from "./Icon";
import { Avatar } from "./ui";
import { ME_TONE, type Account } from "../lib/account";
import { cn } from "../lib/cn";

export type StaffSection =
  | "overview"
  | "proposals"
  | "approvals"
  | "agreements"
  | "messages"
  | "calculator"
  | "model";

const items: { id: StaffSection; label: string; icon: IconName }[] = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "proposals", label: "Proposals", icon: "clipboard" },
  { id: "approvals", label: "Approvals", icon: "shield" },
  { id: "agreements", label: "Agreements", icon: "file" },
  { id: "messages", label: "Messages", icon: "chat" },
  { id: "calculator", label: "Offers", icon: "calculator" },
  { id: "model", label: "Value model", icon: "chart" },
];

interface Props {
  section: StaffSection;
  onChange: (section: StaffSection) => void;
  counts?: Partial<Record<StaffSection, number>>;
  /** Who is signed in to the console, shown at the foot of the rail. */
  account: Account;
  onSignOut: () => void;
}

/**
 * Feature rail for the Grab team dashboard: a horizontal bar on a phone,
 * an icon rail on a tablet, and a labelled sidebar on a desktop.
 */
export default function StaffNav({ section, onChange, counts, account, onSignOut }: Props) {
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

      {/* Signed-in reviewer: last in the rail, first thing to check on a shared screen. */}
      <div className="ml-auto flex shrink-0 items-center gap-1 sm:ml-0 sm:mt-auto sm:flex-col sm:items-stretch sm:gap-1 sm:border-t sm:border-line sm:pt-2">
        <div
          title={`${account.name} · ${account.email}`}
          className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1 sm:justify-center lg:justify-start lg:px-2"
        >
          <Avatar name={account.name} size={26} tone={ME_TONE} />
          <div className="hidden min-w-0 leading-tight lg:block">
            <p className="truncate text-[12.5px] font-medium text-ink">{account.name}</p>
            <p className="truncate text-[11px] text-ink-4">{account.role}</p>
          </div>
        </div>

        <button
          onClick={onSignOut}
          title="Sign out"
          className="flex h-9 shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-ink-2 transition-colors hover:bg-canvas hover:text-ink sm:justify-center lg:justify-start"
        >
          <Icon name="log-out" size={18} className="shrink-0 text-ink-3" />
          <span className="sm:hidden lg:inline">Sign out</span>
        </button>
      </div>
    </nav>
  );
}
