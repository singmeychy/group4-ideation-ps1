import Icon from "./Icon";
import grabLogo from "../assets/grab-logo.svg";
import { cn } from "../lib/cn";
import { deviceViews, roleViews, type Device, type Role } from "../lib/roles";

interface Props {
  role: Role;
  onChange: (role: Role) => void;
  /** Organizer only: the portal inside Grab, or the same portal in a browser. */
  device: Device;
  onDeviceChange: (device: Device) => void;
}

export default function RoleSwitcher({ role, onChange, device, onDeviceChange }: Props) {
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
            {/* On a 320px phone the role tabs matter more than the name. */}
            <p className="hidden truncate text-[13px] font-medium text-ink xs:block sm:text-sm">
              Partnership
            </p>
            {/* Decoration, and the first thing a narrow screen can spare. */}
          </div>
        </div>

        {/* The organizer's portal is one page with two doors — show either. */}
        {role === "organizer" && (
          <div
            role="tablist"
            aria-label="Open the portal as"
            className="ml-auto flex shrink-0 items-center gap-1 rounded-xl bg-canvas p-1"
          >
            {deviceViews.map((d) => {
              const selected = d.id === device;
              return (
                <button
                  key={d.id}
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onDeviceChange(d.id)}
                  aria-label={d.label}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors sm:text-[13px]",
                    selected
                      ? "bg-surface text-brand-dark shadow-soft"
                      : "text-ink-3 hover:text-ink"
                  )}
                >
                  <Icon name={d.icon} size={14} className="shrink-0" />
                  {/* Two tablists only fit side by side once there is room for them. */}
                  <span className="hidden sm:inline">{d.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div
          role="tablist"
          aria-label="Switch demo role"
          className={cn(
            "flex shrink-0 items-center gap-1 rounded-xl bg-canvas p-1",
            role !== "organizer" && "ml-auto"
          )}
        >
          {roleViews.map((r) => {
            const selected = r.id === role;
            return (
              <button
                key={r.id}
                role="tab"
                aria-selected={selected}
                onClick={() => onChange(r.id)}
                aria-label={r.label}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors sm:px-3 sm:py-2 sm:text-[13px]",
                  selected
                    ? "bg-surface text-brand-dark shadow-soft"
                    : "text-ink-3 hover:text-ink"
                )}
              >
                <Icon name={r.icon} size={14} className="shrink-0" />
                <span className="hidden xs:inline">{r.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
