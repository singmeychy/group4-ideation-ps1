import Icon, { type IconName } from "./Icon";
import { cn } from "../lib/cn";

export type PartnershipTab = "home" | "submit" | "track" | "chat";

const tabs: { id: PartnershipTab; label: string; icon: IconName }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "submit", label: "Submit", icon: "clipboard" },
  { id: "track", label: "Track", icon: "chart" },
  { id: "chat", label: "Chat", icon: "chat" },
];

interface Props {
  tab: PartnershipTab;
  onChange: (tab: PartnershipTab) => void;
  /** Small counters shown on a tab, e.g. open proposals or unread messages. */
  counts?: Partial<Record<PartnershipTab, number>>;
}

export default function PartnershipNav({ tab, onChange, counts }: Props) {
  return (
    <nav className="shrink-0 border-t border-line bg-surface/95 backdrop-blur">
      <div className="flex justify-around px-1 py-1.5">
        {tabs.map((t) => {
          const active = t.id === tab;
          const count = counts?.[t.id];
          return (
            <button
              key={t.id}
              onClick={() => onChange(t.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex w-[72px] flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10.5px] font-medium transition-colors",
                active ? "text-brand" : "text-ink-4 hover:text-ink-3"
              )}
            >
              <span className="relative">
                <Icon name={t.icon} size={20} />
                {!!count && (
                  <span className="tnum absolute -right-2.5 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] font-bold text-white">
                    {count}
                  </span>
                )}
              </span>
              <span className={cn(active && "font-semibold")}>{t.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
