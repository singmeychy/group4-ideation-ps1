import Icon, { type IconName } from "./Icon";
import { cn } from "../lib/cn";
import partnershipIcon from "../assets/partnership.png";

interface Props {
  /** Opens the Grab Event Partner Portal (operated by EventDesk). */
  onOpenEvents: () => void;
}

const apps: { id: string; icon: IconName; img?: string; label: string }[] = [
  { id: "transport", icon: "car", label: "Transport" },
  { id: "express", icon: "send", label: "Express" },
  { id: "mart", icon: "store", label: "Mart" },
  { id: "food", icon: "bowl", label: "Food" },
  { id: "wallet", icon: "wallet", label: "Payment" },
  { id: "gonow", icon: "location", label: "GoNow" },
  { id: "mall", icon: "tag", label: "Mall" },
  { id: "ridelater", icon: "calendar", label: "Ride later" },
  { id: "more", icon: "grid", label: "More" },
  { id: "events", icon: "handshake", img: partnershipIcon, label: "Partner with Grab" },
];

const navItems: { icon: IconName; label: string; active?: boolean }[] = [
  { icon: "home", label: "Home", active: true },
  { icon: "location", label: "Moments" },
  { icon: "wallet", label: "Payment" },
  { icon: "clock", label: "Activity" },
  { icon: "chat", label: "Messages" },
];

/**
 * The familiar Grab super-app home. Its only job in the demo is to be the
 * front door: the "Partner with Grab" tile opens the Event Partner Portal,
 * a web portal run by EventDesk that also works outside the app.
 */
export default function GrabHome({ onOpenEvents }: Props) {
  return (
    <div className="flex min-h-full flex-col bg-surface">
      <div className="bg-gradient-to-b from-brand-deep to-brand-dark px-4 pb-5 pt-4">
        <div className="flex items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-full bg-surface px-3.5 py-2.5 text-[13px] text-ink-4">
            <Icon name="search" size={16} />
            Search places
          </div>
          <div className="grid h-9 w-9 place-items-center rounded-full bg-white/15 text-white">
            <Icon name="bell" size={18} />
          </div>
          <div className="grid h-9 w-9 place-items-center rounded-full bg-white/15 text-white">
            <Icon name="users" size={18} />
          </div>
        </div>
      </div>

      <div className="flex-1 px-4 pb-6">
        {/* Service grid — Partnership is the one live tile */}
        <div className="-mt-3 grid grid-cols-5 gap-y-4 rounded-card border border-line bg-surface px-3 py-4 shadow-soft">
          {apps.map((app) => {
            const live = app.id === "events";
            return (
              <button
                key={app.id}
                onClick={live ? onOpenEvents : undefined}
                disabled={!live}
                className="flex flex-col items-center gap-1.5 disabled:cursor-default"
              >
                <span
                  className={cn(
                    "relative grid h-11 w-11 place-items-center rounded-xl transition-transform",
                    live
                      ? "bg-brand text-white shadow-soft hover:scale-105"
                      : "bg-canvas text-ink-4"
                  )}
                >
                  {app.img ? (
                    <img
                      src={app.img}
                      alt=""
                      className="w-[26px] brightness-0 invert"
                    />
                  ) : (
                    <Icon name={app.icon} size={20} />
                  )}
                  {live && (
                    <span className="absolute -right-2 -top-1.5 rounded-full bg-[#e03131] px-1.5 py-px text-[8px] font-bold tracking-wide text-white">
                      NEW
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "text-[10.5px] leading-tight",
                    live ? "font-semibold text-ink" : "text-ink-3"
                  )}
                >
                  {app.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pointer so a judge knows exactly where to click */}
        <button
          onClick={onOpenEvents}
          className="mt-4 flex w-full items-center gap-3 rounded-card border border-brand-line bg-brand-soft p-3.5 text-left"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-white">
            <img src={partnershipIcon} alt="" className="w-[24px] brightness-0 invert" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-ink">
              Start here: Partner with Grab
            </span>
            <span className="block text-[11.5px] leading-snug text-ink-2">
              Running an event? Send a proposal through the Event Partner Portal.
            </span>
            <span className="mt-0.5 block text-[10.5px] text-ink-4">Operated by EventDesk</span>
          </span>
          <Icon name="arrow-right" size={18} className="shrink-0 text-brand-dark" />
        </button>

        <div className="mt-5 overflow-hidden rounded-card bg-gradient-to-r from-brand-dark to-brand p-4 text-white">
          <p className="text-[11px] uppercase tracking-wide opacity-80">Order now</p>
          <p className="mt-1 text-3xl font-extrabold leading-none">50% OFF</p>
          <p className="mt-1 text-[11.5px] opacity-85">on selected menu</p>
        </div>
      </div>

      <nav className="sticky bottom-0 flex justify-around border-t border-line bg-surface/95 py-2 backdrop-blur">
        {navItems.map((n) => (
          <div
            key={n.label}
            className={cn(
              "flex w-14 flex-col items-center gap-0.5 text-[10px]",
              n.active ? "font-semibold text-brand" : "text-ink-4"
            )}
          >
            <Icon name={n.icon} size={19} />
            {n.label}
          </div>
        ))}
      </nav>
    </div>
  );
}
