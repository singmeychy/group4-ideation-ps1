import { useEffect, useState } from "react";
import { useProposals } from "../context/proposalStore";
import { useOrganizerThreads, type Thread } from "../lib/threads";
import { organizerProgress } from "../lib/status";
import PortalHome from "./PortalHome";
import ProposalTrack from "./ProposalTrack";
import OrganizerProposal from "./OrganizerProposal";
import OrganizerChat from "./OrganizerChat";
import OrganizerForm from "../pages/OrganizerForm";
import Icon, { type IconName } from "./Icon";
import type { Proposal } from "../types/proposal";
import { Avatar, Button } from "./ui";
import { ME_TONE, type Account } from "../lib/account";
import grabLogo from "../assets/grab-logo.svg";
import { cn } from "../lib/cn";

export type PortalTab = "home" | "new" | "mine" | "messages";

/** The brand the portal runs under. */
const PORTAL_HOST = "eventdesk.com";

const TABS: { id: PortalTab; label: string; title: string; icon: IconName }[] = [
  { id: "home", label: "Home", title: "Partnership", icon: "home" },
  { id: "new", label: "New", title: "New proposal", icon: "clipboard" },
  { id: "mine", label: "Proposals", title: "My proposals", icon: "chart" },
  { id: "messages", label: "Messages", title: "Messages", icon: "chat" },
];

/** "Partnership" is the portal's name in the sidebar, not a destination. */
const navLabel = (tab: PortalTab) =>
  tab === "home" ? "Home" : TABS.find((t) => t.id === tab)!.title;

interface PortalProps {
  /** Whoever signed in — their own details if they registered. */
  account: Account;
  /** Ends the session — the portal has no other way to change account. */
  onSignOut: () => void;
}

/**
 * The Grab Event Partner Portal: one responsive web app.
 *
 * It is built to be embedded later — dropped into the Grab app as a mini app
 * in a webview — so there is no second layout to keep in step. At a phone's
 * width the navigation sits in a bottom tab bar and the account opens as a
 * sheet, which is what it will be inside Grab.
 *
 * From `md` up the same four destinations move into a left sidebar, which is
 * what a desktop expects of a portal you work in rather than visit: the
 * navigation stops competing with the page for the top of the screen, the
 * brand and the account each get a corner of their own, and what is left of
 * the header is one line naming the screen you are on. Nothing below the
 * chrome knows the difference.
 */
export default function OrganizerPortal({ account, onSignOut }: PortalProps) {
  const { proposals } = useProposals();
  const threads = useOrganizerThreads();
  const [tab, setTab] = useState<PortalTab>("home");
  const [openId, setOpenId] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  /** When each thread was last opened, so Grab's replies stop looking new. */
  const [readAt, setReadAt] = useState<Record<string, number>>({});

  const mine = proposals.filter((p) => p.isMine);
  const needsAction = mine.filter((p) => organizerProgress(p.status).action).length;

  const isUnread = (t: Thread) => t.awaitingMe && (t.last?.time ?? 0) > (readAt[t.id] ?? 0);
  const unread = threads.filter(isUnread).length;

  function go(next: PortalTab) {
    setTab(next);
    setProfileOpen(false);
    setOpenId(null);
    setSubmitted(false);
    if (next === "messages") setChatId(null);
  }

  function openProposal(id: string) {
    setTab("mine");
    setOpenId(id);
    setSubmitted(false);
  }

  function openChat(id: string) {
    setReadAt((r) => ({ ...r, [id]: Date.now() }));
    setChatId(id);
    setTab("messages");
    setOpenId(null);
  }

  const counts: Partial<Record<PortalTab, number>> = { mine: needsAction, messages: unread };

  /**
   * One title for the screen, decided here: a sub-screen names itself, the
   * destination names it otherwise. Saves repeating the same heading inside
   * every screen, and gives back somewhere honest to point.
   */
  const openThread =
    tab === "messages" && chatId ? threads.find((t) => t.id === chatId) : undefined;
  const shownProposal =
    tab === "mine" && openId ? proposals.find((p) => p.id === openId) : undefined;
  const title = shownProposal?.eventName ?? openThread?.title ?? navLabel(tab);
  /** The desktop keeps the inbox on screen, so it names the tab, not the thread. */
  const deskSub = Boolean(openId || submitted);
  const deskTitle = shownProposal?.eventName ?? navLabel(tab);

  /**
   * Messages is a height-bound screen, not a scrolling page: the thread
   * scrolls inside it. On a phone that is the open conversation alone; from
   * `md` up the inbox and the conversation stand side by side, so the screen
   * is height-bound whether or not a thread is open.
   */
  const messages = tab === "messages";
  /** On a phone an open conversation is the whole screen — no page padding. */
  const chatOpen = Boolean(openThread);

  /** A screen opened on top of a tab: a proposal, a conversation, a receipt. */
  const subOpen = Boolean(openId || (tab === "messages" && chatId) || submitted);

  /**
   * How wide the page is allowed to run. A form, an agreement or a thread is
   * reading-width work and stays narrow however big the window is. The home
   * screen and the proposal list are made of rows and cards, which can use
   * the room — left anchored at a reading width on a 1600px display they
   * strand half the screen as empty gutter.
   */
  /**
   * One width for every screen, so the page keeps the same left edge as the
   * header above it and the same margin down the right however you move
   * around. Screens that would be too wide to read straight across — the
   * form, a proposal — divide that width themselves rather than shrink the
   * whole column and leave a lopsided gap beside it.
   */
  const columnMax = submitted ? "max-w-4xl" : "max-w-7xl";

  function goBack() {
    if (openId) return setOpenId(null);
    if (tab === "messages" && chatId) return setChatId(null);
    if (submitted) return setSubmitted(false);
    if (tab !== "home") return go("home");
  }

  return (
    <div className="relative flex h-full bg-canvas">
      {/* The desktop navigation: brand at the top, account at the foot, the
          four destinations between them. Hidden where a thumb navigates. */}
      <SideNav
        tab={tab}
        counts={counts}
        account={account}
        profileOpen={profileOpen}
        onGo={go}
        onProfile={() => setProfileOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/*
          A phone's header: the brand, or — on a screen opened on top of a tab
          — the way back and what you opened. The tabs are at the bottom,
          where a thumb can reach them.
        */}
        <header className="shrink-0 border-b border-line bg-surface md:hidden">
          <div className="flex items-center gap-2.5 px-4 pb-2.5 pt-3">
            {subOpen ? (
              <>
                <button
                  onClick={goBack}
                  aria-label="Back"
                  className="-ml-1.5 grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-muted-soft"
                >
                  <Icon name="arrow-left" size={20} />
                </button>
                <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
                  {title}
                </p>
              </>
            ) : (
              <div className="flex min-w-0 items-center gap-2.5">
                <img src={grabLogo} alt="Grab" className="h-[19px] w-auto shrink-0" />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[15px] font-semibold text-ink">Partnership</p>
                  <p className="truncate text-[11px] text-ink-3">
                    Event organizer · {PORTAL_HOST}
                  </p>
                </div>
              </div>
            )}

            <div className="ml-auto flex shrink-0 items-center gap-0.5">
              <Notifications
                proposals={mine}
                threads={threads}
                isUnread={isUnread}
                onOpenProposal={openProposal}
                onOpenChat={openChat}
              />
              <button
                onClick={() => setProfileOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={profileOpen}
                aria-label={`Account: ${account.name}`}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-muted-soft"
              >
                <Avatar name={account.name} size={28} tone={ME_TONE} />
              </button>
            </div>
          </div>
        </header>

        {/*
          All a desktop header has left to do: name the screen, and offer the
          one step back out of whatever is open on top of it.
        */}
        <header className="hidden h-14 shrink-0 items-center gap-2 border-b border-line bg-surface px-6 md:flex">
          {deskSub && (
            <button
              onClick={goBack}
              aria-label={`Back to ${navLabel(tab)}`}
              className="-ml-2 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-canvas hover:text-ink"
            >
              <Icon name="arrow-left" size={18} />
            </button>
          )}
          <h1 className="min-w-0 truncate text-[15px] font-semibold text-ink">{deskTitle}</h1>
          {deskSub && (
            <span className="truncate text-[12px] text-ink-4">in {navLabel(tab)}</span>
          )}

          {/* What is waiting on the organizer: it belongs to the portal, not
              to the screen they happen to be on, so it lives in the header
              rather than on any one tab. */}
          <div className="ml-auto shrink-0">
            <Notifications
              proposals={mine}
              threads={threads}
              isUnread={isUnread}
              onOpenProposal={openProposal}
              onOpenChat={openChat}
            />
          </div>
        </header>

        <main className="scroll-quiet flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-canvas">
          <div
            key={`${tab}-${openId ?? ""}-${submitted}`}
            className={cn(
              // No `mx-auto`: beside a sidebar, a centred column leaves a
              // dead gutter between the navigation and the page, and puts
              // the content out of line with the header above it. Anchored
              // left, the heading and the page share one edge.
              "animate-fade @container flex w-full min-w-0 flex-1 flex-col",
              columnMax,
              messages
                ? cn(
                    "min-h-0 md:h-full md:px-6 md:py-5",
                    chatOpen ? "h-full px-0" : "px-4 py-4"
                  )
                : "px-4 py-4 sm:px-6 sm:py-5"
            )}
          >
            {tab === "home" && (
              <PortalHome
                onNew={() => go("new")}
                onOpenProposal={openProposal}
                onSeeAll={() => go("mine")}
              />
            )}

            {tab === "new" &&
              (submitted ? (
                <Submitted onMine={() => go("mine")} onAnother={() => setSubmitted(false)} />
              ) : (
                <OrganizerForm
                  accountEmail={account.email}
                  onSubmitted={() => setSubmitted(true)}
                />
              ))}

            {tab === "mine" &&
              (openId ? (
                <OrganizerProposal
                  proposalId={openId}
                  onOpenChat={() => openChat(openId)}
                />
              ) : (
                <ProposalTrack onOpenProposal={openProposal} onNew={() => go("new")} />
              ))}

            {tab === "messages" && (
              <OrganizerChat openId={chatId} onOpen={openChat} isUnread={isUnread} />
            )}
          </div>
        </main>

        {/* Thumb-reach navigation, and what the mini app will show inside Grab. */}
        <nav
          aria-label="Portal"
          className="shrink-0 border-t border-line bg-surface/95 backdrop-blur md:hidden"
        >
          <div className="flex items-stretch justify-around px-1 pb-1.5 pt-1.5">
            {TABS.map((t) => {
              const active = t.id === tab;
              const count = counts[t.id];
              return (
                <button
                  key={t.id}
                  onClick={() => go(t.id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1 text-[10px] leading-none transition-colors",
                    active ? "font-semibold text-brand" : "text-ink-4 hover:text-ink-3"
                  )}
                >
                  <span className="relative">
                    <Icon name={t.icon} size={20} />
                    {!!count && (
                      <span className="tnum absolute -right-2 -top-1.5 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-brand px-1 text-[9px] font-semibold text-white ring-2 ring-surface">
                        {count}
                      </span>
                    )}
                  </span>
                  <span className="max-w-full truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {profileOpen && (
        <AccountSheet
          account={account}
          onClose={() => setProfileOpen(false)}
          onSignOut={onSignOut}
        />
      )}
    </div>
  );
}

/* ----------------------------------------------------------- Notifications */

/**
 * What is waiting on the organizer, and nothing else.
 *
 * Every row here is something only they can do — an offer to answer, an
 * agreement to sign, a reply to read. Grab working on a proposal is news,
 * but it is not a notification: it would fill this list with rows that do
 * nothing when you press them, and then the badge would stop meaning
 * "something needs you".
 *
 * Read from the proposals and threads themselves rather than kept as its own
 * list, so there is no second copy to fall out of step with the portal.
 */
function Notifications({
  proposals,
  threads,
  isUnread,
  onOpenProposal,
  onOpenChat,
}: {
  proposals: Proposal[];
  threads: Thread[];
  isUnread: (thread: Thread) => boolean;
  onOpenProposal: (id: string) => void;
  onOpenChat: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const waiting = proposals
    .filter((p) => organizerProgress(p.status).action)
    .map((p) => ({
      id: `p-${p.id}`,
      icon: p.status === "agreement_sent" ? ("pen" as IconName) : ("ticket" as IconName),
      title: p.eventName,
      detail: organizerProgress(p.status).caption,
      onOpen: () => onOpenProposal(p.id),
    }));

  const replies = threads.filter(isUnread).map((t) => ({
    id: `t-${t.id}`,
    icon: "chat" as IconName,
    title: t.title,
    detail: t.last ? `Grab replied: ${t.last.text}` : "Grab replied",
    onOpen: () => onOpenChat(t.id),
  }));

  const items = [...waiting, ...replies];

  return (
    <div className="relative flex shrink-0">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          items.length ? `Notifications: ${items.length} waiting` : "Notifications: nothing waiting"
        }
        className={cn(
          "relative grid h-10 w-10 place-items-center rounded-full transition-colors md:h-9 md:w-9 md:rounded-lg",
          open ? "bg-canvas text-ink" : "text-ink-3 hover:bg-canvas hover:text-ink"
        )}
      >
        <Icon name="bell" size={19} />
        {items.length > 0 && (
          <span className="tnum absolute right-1 top-1 grid h-[16px] min-w-[16px] place-items-center rounded-full bg-warn px-1 text-[10px] font-semibold text-white ring-2 ring-surface md:right-0.5 md:top-0.5">
            {items.length > 9 ? "9+" : items.length}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-30 cursor-default bg-ink/10 md:bg-transparent"
          />
          <div
            role="dialog"
            aria-label="Notifications"
            className="animate-rise absolute right-0 top-full z-40 mt-2 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-card border border-line bg-surface shadow-float"
          >
            <p className="border-b border-line px-3.5 py-2.5 text-[13px] font-semibold text-ink">
              Waiting on you
            </p>

            {items.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-8 text-center">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-soft text-brand-dark">
                  <Icon name="check-circle" size={19} />
                </span>
                <p className="mt-2.5 text-[13px] font-medium text-ink-2">You're all caught up</p>
                <p className="mt-1 text-[12px] text-ink-4">
                  Grab will tell you here when there is something to do.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      onClick={() => {
                        item.onOpen();
                        setOpen(false);
                      }}
                      className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-canvas"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-warn-soft text-warn">
                        <Icon name={item.icon} size={16} />
                      </span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-[13px] font-medium text-ink">
                          {item.title}
                        </span>
                        <span className="block truncate text-[11.5px] text-ink-3">
                          {item.detail}
                        </span>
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

/**
 * The desktop navigation. A column rather than a row of tabs: a portal is
 * somewhere you work, and the vertical list has room for the full name of
 * each destination and for what is waiting there, without the labels having
 * to shorten as they do in a bottom bar.
 *
 * The brand sits at the top and the account at the foot, so the middle holds
 * nothing but the four places you can go.
 */
function SideNav({
  tab,
  counts,
  account,
  profileOpen,
  onGo,
  onProfile,
}: {
  tab: PortalTab;
  counts: Partial<Record<PortalTab, number>>;
  account: Account;
  profileOpen: boolean;
  onGo: (next: PortalTab) => void;
  onProfile: () => void;
}) {
  return (
    <div className="hidden w-[15rem] shrink-0 flex-col border-r border-line bg-surface md:flex lg:w-[16.5rem]">
      <div className="flex items-center gap-2.5 px-5 pb-4 pt-5">
        <img src={grabLogo} alt="Grab" className="h-[19px] w-auto shrink-0" />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[15px] font-semibold text-ink">Partnership</p>
          <p className="truncate text-[11px] text-ink-3">Event organizer</p>
        </div>
      </div>

      <nav aria-label="Portal" className="flex-1 space-y-0.5 px-3">
        {TABS.map((t) => {
          const active = t.id === tab;
          const count = counts[t.id];
          return (
            <button
              key={t.id}
              onClick={() => onGo(t.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13.5px] transition-colors",
                active
                  ? "bg-brand-soft font-semibold text-brand-dark"
                  : "font-medium text-ink-2 hover:bg-canvas hover:text-ink"
              )}
            >
              <Icon
                name={t.icon}
                size={17}
                className={cn("shrink-0", active ? "text-brand-dark" : "text-ink-3")}
              />
              <span className="min-w-0 flex-1 truncate">{navLabel(t.id)}</span>
              {!!count && (
                <span
                  className={cn(
                    "tnum grid h-[19px] min-w-[19px] shrink-0 place-items-center rounded-full px-1 text-[11px] font-semibold",
                    active ? "bg-brand text-white" : "bg-muted-soft text-ink-2"
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-line p-3">
        <button
          onClick={onProfile}
          aria-haspopup="dialog"
          aria-expanded={profileOpen}
          aria-label={`Account: ${account.name}`}
          className="flex w-full items-center gap-2.5 rounded-[10px] px-2 py-2 text-left transition-colors hover:bg-canvas"
        >
          <Avatar name={account.name} size={30} tone={ME_TONE} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[13px] font-medium text-ink">
              {account.name}
            </span>
            <span className="block truncate text-[11px] text-ink-3">{account.org}</span>
          </span>
          <Icon name="chevron-up" size={15} className="shrink-0 text-ink-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * What sits behind the avatar: the Grab account the mini app inherited, and
 * who runs the portal. A bottom sheet on a phone, because that is where one
 * puts something you glance at and dismiss; on a desktop a menu standing on
 * the account button it came from, at the foot of the sidebar.
 */
function AccountSheet({
  account,
  onClose,
  onSignOut,
}: {
  account: Account;
  onClose: () => void;
  onSignOut: () => void;
}) {
  const rows: { icon: IconName; label: string; value: string }[] = [
    { icon: "phone", label: "Mobile", value: account.phone },
    { icon: "file", label: "Email", value: account.email },
  ];

  return (
    <div
      role="dialog"
      aria-label="Account"
      className="absolute inset-0 z-20 flex flex-col justify-end md:items-start"
    >
      <button
        aria-label="Close account"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-ink/35 md:bg-ink/10"
      />

      {/* A sheet on a phone, a menu under the avatar on a desktop. */}
      <div
        className="animate-sheet relative rounded-t-2xl bg-surface pb-5 shadow-float md:animate-rise md:mb-3 md:ml-3 md:w-[20rem] md:max-w-[calc(100%-1.5rem)] md:rounded-2xl md:border md:border-line"
      >
        {/* The grabber reads as a sheet; on a desktop it is a menu, so it goes. */}
        <div className="flex justify-center pb-1 pt-2.5 md:hidden">
          <span className="h-1 w-9 rounded-full bg-line" />
        </div>

        <div className="flex items-center gap-3 px-4 pb-3 pt-1.5 md:pt-4">
          <Avatar name={account.name} size={40} tone={ME_TONE} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-medium text-ink">{account.name}</p>
            <p className="truncate text-[12px] text-ink-3">{account.org}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-3 transition-colors hover:bg-muted-soft"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <dl className="px-4">
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
            {rows.map((r) => (
              <div key={r.label} className="flex items-center gap-3 bg-surface px-3 py-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-canvas text-ink-3">
                  <Icon name={r.icon} size={15} />
                </span>
                <div className="min-w-0">
                  <dt className="text-[11px] text-ink-4">{r.label}</dt>
                  <dd className="truncate text-[13px] text-ink">{r.value}</dd>
                </div>
              </div>
            ))}
          </div>
        </dl>

        <div className="px-4 pt-3">
          <Button block variant="secondary" icon="log-out" onClick={onSignOut}>
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}

function Submitted({ onMine, onAnother }: { onMine: () => void; onAnother: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-12 text-center">
      <div className="animate-rise grid h-16 w-16 place-items-center rounded-full bg-brand-soft text-brand">
        <Icon name="check-circle" size={32} />
      </div>
      <h2 className="mt-4 text-lg font-medium text-ink">Proposal submitted</h2>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-ink-3">
        Grab will reply here with an offer
      </p>
      <div className="mt-5 flex w-full max-w-xs flex-col gap-2">
        <Button block icon="chart" onClick={onMine}>
          View my proposals
        </Button>
        <Button block variant="secondary" icon="clipboard" onClick={onAnother}>
          Submit another
        </Button>
      </div>
    </div>
  );
}
