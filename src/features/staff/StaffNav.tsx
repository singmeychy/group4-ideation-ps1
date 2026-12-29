import { useEffect, useRef, useState } from "react";
import Icon, { type IconName } from "@/shared/ui/Icon";
import { STAFF_SECTIONS, type StaffSection } from "@/features/staff/staffSections";
import { Avatar } from "@/shared/ui/ui";
import { ME_TONE, type Account } from "@/features/auth/account";
import { useProposals } from "@/store/proposalStore";
import { useThreads } from "@/features/messages/threads";
import type { Proposal } from "@/types/proposal";
import grabLogo from "@/assets/grab-logo.svg";
import { cn } from "@/shared/ui/cn";

export type { StaffSection };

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
  const isSuperAdmin = account.staffRole === "super_admin";
  const sections = STAFF_SECTIONS.filter(
    (item) => !item.superAdminOnly || isSuperAdmin,
  );

  return (
    <nav
      aria-label="Dashboard sections"
      className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-surface p-2 sm:w-[76px] sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r sm:p-3 lg:w-[240px]"
    >
      {/*
        Who this console belongs to, said once and said plainly: the same
        Grab mark the organizer sees, and a name that distinguishes the
        team's side of the portal from the organizer's.
      */}
      <div className="flex shrink-0 items-center gap-2 pr-2 sm:justify-center sm:border-b sm:border-line sm:pb-2.5 sm:pr-0 lg:justify-start lg:px-1.5 lg:pt-0.5">
        <img src={grabLogo} alt="Grab" className="h-[18px] w-auto shrink-0" />
        <div className="hidden min-w-0 leading-tight lg:block">
          <p className="truncate text-[13px] font-semibold text-ink">Grab Partnership</p>
          <p className="truncate text-[11px] text-ink-4">Internal team console</p>
        </div>
      </div>

      {sections.map((item) => {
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
            <p className="truncate text-[11px] text-ink-4">
              {isSuperAdmin ? "Super Admin" : "Admin"} · {account.role}
            </p>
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

/* ------------------------------------------------------------ Notifications */

interface Alert {
  id: string;
  icon: IconName;
  label: string;
  detail: string;
  count: number;
  /** Where the work is actually done. */
  section: StaffSection;
  /** Something a person is waiting on, as against a thing merely queued. */
  urgent?: boolean;
}

/**
 * What is waiting on the team right now, read from the proposals themselves
 * rather than kept as its own list of messages: a notification here is only
 * ever "N proposals are sitting in this state", so storing it separately
 * would mean two sources that could disagree.
 *
 * Opening one is the point — every row lands on the screen where that work
 * is done, so the bell is a way in and not just an announcement.
 */
export function Notifications({
  onGo,
  className,
}: {
  onGo: (s: StaffSection) => void;
  className?: string;
}) {
  const { proposals } = useProposals();
  const threads = useThreads();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Escape closes it, as it would any menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const n = (fn: (p: Proposal) => boolean) => proposals.filter(fn).length;
  const replies = threads.filter((t) => t.awaitingMe).length;

  const all: Alert[] = [
    {
      id: "new",
      icon: "clipboard",
      label: "New proposals",
      detail: "Submitted and not yet opened",
      count: n((p) => p.status === "submitted"),
      section: "proposals",
      urgent: true,
    },
    {
      id: "countered",
      icon: "refresh",
      label: "Changes proposed",
      detail: "An organizer answered your offer",
      count: n((p) => p.status === "organizer_countered"),
      section: "proposals",
      urgent: true,
    },
    {
      id: "replies",
      icon: "chat",
      label: "Messages to answer",
      detail: "The organizer spoke last",
      count: replies,
      section: "messages",
      urgent: true,
    },
    {
      id: "approval",
      icon: "shield",
      label: "Waiting on approval",
      detail: "An offer needs a second pair of eyes",
      count: n((p) => p.status === "pending_approval" || p.status === "offer_accepted"),
      section: "approvals",
    },
    {
      id: "agreement",
      icon: "file",
      label: "Agreements to send",
      detail: "Approved, not yet with the organizer",
      count: n((p) => p.status === "approved"),
      section: "agreements",
    },
  ];
  const alerts = all.filter((a) => a.count > 0);

  /** The badge counts things to act on, not rows in the panel. */
  const total = alerts.reduce((sum, a) => sum + a.count, 0);
  const urgent = alerts.some((a) => a.urgent);

  return (
    <div ref={box} className={cn("relative flex shrink-0", className)}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={total ? `Notifications: ${total} waiting` : "Notifications: nothing waiting"}
        className={cn(
          "relative grid h-9 w-9 place-items-center rounded-lg border transition-colors",
          open
            ? "border-line bg-canvas text-ink"
            : "border-transparent text-ink-3 hover:bg-canvas hover:text-ink"
        )}
      >
        <Icon name="bell" size={18} />
        {total > 0 && (
          <span
            className={cn(
              "tnum absolute -right-0.5 -top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full px-1 text-[10px] font-semibold text-white ring-2 ring-surface",
              urgent ? "bg-warn" : "bg-brand"
            )}
          >
            {total > 99 ? "99+" : total}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-30 cursor-default bg-ink/10 sm:bg-transparent"
          />
          {/* Hanging from the bell it belongs to, at the right of the header. */}
          <div
            role="dialog"
            aria-label="Notifications"
            className="animate-rise absolute right-0 top-full z-40 mt-2 w-[min(21rem,calc(100vw-1.5rem))] overflow-hidden rounded-card border border-line bg-surface shadow-float"
          >
            <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
              <p className="text-[13px] font-semibold text-ink">Waiting on the team</p>
              {total > 0 && (
                <span className="tnum text-[11px] text-ink-4">{total} in total</span>
              )}
            </div>

            {alerts.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-8 text-center">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-soft text-brand-dark">
                  <Icon name="check-circle" size={19} />
                </span>
                <p className="mt-2.5 text-[13px] font-medium text-ink-2">Nothing waiting</p>
                <p className="mt-1 text-[12px] text-ink-4">
                  Every proposal is with the organizer.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {alerts.map((a) => (
                  <li key={a.id}>
                    <button
                      onClick={() => {
                        onGo(a.section);
                        setOpen(false);
                      }}
                      className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-canvas"
                    >
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-lg",
                          a.urgent ? "bg-warn-soft text-warn" : "bg-brand-soft text-brand-dark"
                        )}
                      >
                        <Icon name={a.icon} size={16} />
                      </span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-[13px] font-medium text-ink">
                          {a.label}
                        </span>
                        <span className="block truncate text-[11.5px] text-ink-4">{a.detail}</span>
                      </span>
                      <span className="tnum shrink-0 text-[13px] font-semibold text-ink-2">
                        {a.count}
                      </span>
                      <Icon name="arrow-right" size={14} className="shrink-0 text-ink-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
