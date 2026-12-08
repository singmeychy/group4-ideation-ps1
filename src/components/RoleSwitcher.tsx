import Icon from "./Icon";
import { cn } from "../lib/cn";
import { roleViews, type Role } from "../lib/roles";

interface Props {
  role: Role;
  onChange: (role: Role) => void;
}

export default function RoleSwitcher({ role, onChange }: Props) {
  return (
    <header className="shrink-0 border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white">
            <Icon name="handshake" size={20} />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold text-ink">Grab Event Partner</p>
            <p className="text-[11px] text-ink-3">Interactive prototype</p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Switch demo role"
          className="ml-auto flex items-center gap-1 rounded-xl bg-canvas p-1"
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
                  "flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors",
                  selected
                    ? "bg-surface text-brand-dark shadow-soft"
                    : "text-ink-3 hover:text-ink"
                )}
              >
                <Icon name={r.icon} size={15} />
                {r.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
