import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import { useOrganizerThreads, type Thread } from "../lib/threads";
import { organizerProgress } from "../lib/status";
import PortalHome from "./PortalHome";
import ProposalTrack from "./ProposalTrack";
import OrganizerProposal from "./OrganizerProposal";
import OrganizerChat from "./OrganizerChat";
import OrganizerForm from "../pages/OrganizerForm";
import Icon, { type IconName } from "./Icon";
import { Avatar, Button } from "./ui";
import { ME_TONE, ORGANIZER } from "../lib/account";
import grabLogo from "../assets/grab-logo.svg";
import { cn } from "../lib/cn";

export type PortalTab = "home" | "new" | "mine" | "messages";

/** The brand the portal runs under outside the Grab app. */
const PORTAL_HOST = "eventdesk.com";

/** Where this prototype is actually deployed. */
const PORTAL_LINK_HOST = "grab-event-logistics.vercel.app";

/** ?view=desktop lands straight on the browser layout of the organizer portal. */
const PORTAL_URL = `https://${PORTAL_LINK_HOST}/?view=desktop`;

const TABS: { id: PortalTab; label: string; title: string; icon: IconName }[] = [
  { id: "home", label: "Home", title: "Partnership", icon: "home" },
  { id: "new", label: "New", title: "New proposal", icon: "clipboard" },
  { id: "mine", label: "Proposals", title: "My proposals", icon: "chart" },
  { id: "messages", label: "Messages", title: "Messages", icon: "chat" },
];

/** How the portal is being used: inside Grab, or in a browser. */
export type PortalLayout = "app" | "web";

interface PortalProps {
  /** Only a mini app can leave to Grab; on the web there is nowhere to go. */
  onBackToApp?: () => void;
  layout?: PortalLayout;
  /** Ends the session — the portal has no other way to change account. */
  onSignOut: () => void;
}

/**
 * The Grab Event Partner Portal. One set of screens, two ways in: as a mini
 * app it takes over the phone with a Grab header and a tab bar; at
 * eventdesk.com the same screens sit under a web nav. Nothing below the
 * chrome knows which one it is.
 */
export default function OrganizerPortal({
  onBackToApp,
  layout = "app",
  onSignOut,
}: PortalProps) {
  const web = layout === "web";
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
   * The header chevron does what back does in any mini app: one step back,
   * and only out to Grab when there is nowhere left to go. Without this it
   * would throw you out of the portal from inside a proposal.
   */
  const atRoot = tab === "home";

  /**
   * One title, and the bottom bar decides it: a sub-screen names itself, a
   * tab otherwise. Saves repeating the same heading inside every screen.
   */
  const openThread =
    tab === "messages" && chatId ? threads.find((t) => t.id === chatId) : undefined;
  const shownProposal =
    tab === "mine" && openId ? proposals.find((p) => p.id === openId) : undefined;
  const title =
    shownProposal?.eventName ?? openThread?.title ?? TABS.find((t) => t.id === tab)!.title;

  /** An open conversation is the screen: no page padding, no page scroll. */
  const chatOpen = Boolean(openThread);

  /** A screen opened on top of a tab: a proposal, a conversation, a receipt. */
  const subOpen = Boolean(openId || (tab === "messages" && chatId) || submitted);

  function goBack() {
    if (openId) return setOpenId(null);
    if (tab === "messages" && chatId) return setChatId(null);
    if (submitted) return setSubmitted(false);
    if (tab !== "home") return go("home");
    onBackToApp?.();
  }

  return (
    <div className="relative flex h-full flex-col bg-canvas">
      {web ? (
        /* On the web the portal says what it is and keeps its nav on top. */
        <header className="shrink-0 border-b border-line bg-surface">
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 pb-2 pt-3">
            <img src={grabLogo} alt="Grab" className="h-[19px] w-auto shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[15px] font-semibold text-ink">Partnership</p>
              <p className="truncate text-[11px] text-ink-3">
                operated by EventDesk · {PORTAL_HOST}
              </p>
            </div>
            <button
              onClick={() => setProfileOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={profileOpen}
              aria-label={`Account: ${ORGANIZER.name}`}
              className="ml-auto flex shrink-0 items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 transition-colors hover:border-ink-4"
            >
              <Avatar name={ORGANIZER.name} size={26} tone={ME_TONE} />
              <span className="hidden text-[12px] font-medium text-ink-2 sm:block">
                {ORGANIZER.org}
              </span>
            </button>
          </div>

          <nav aria-label="Portal" className="mx-auto max-w-5xl px-6">
            <div className="no-scrollbar -mb-px flex gap-1 overflow-x-auto">
              {TABS.map((t) => {
                const active = t.id === tab;
                const count = counts[t.id];
                return (
                  <button
                    key={t.id}
                    onClick={() => go(t.id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors",
                      active
                        ? "border-brand text-brand-dark"
                        : "border-transparent text-ink-3 hover:text-ink"
                    )}
                  >
                    <Icon name={t.icon} size={15} />
                    {/* "Partnership" is the site's name up top, not a tab. */}
                    {t.id === "home" ? "Home" : t.title}
                    {!!count && (
                      <span className="tnum grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold text-white">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        </header>
      ) : (
        /*
          Mini app chrome, kept to what a mini app needs: a way back to Grab,
          where you are, and who you are. Everything else is a screen.
        */
        <header className="shrink-0 border-b border-line bg-surface">
          <div className="flex h-12 items-center gap-1 px-1.5">
            <button
              onClick={goBack}
              aria-label={atRoot ? "Back to Grab app" : "Back"}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-muted-soft"
            >
              <Icon name="arrow-left" size={20} />
            </button>
            <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
              {title}
            </p>
            {/* Signed in with Grab — the mini app never asks for a login. */}
            <button
              onClick={() => setProfileOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={profileOpen}
              aria-label={`Account: ${ORGANIZER.name}`}
              className="mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-muted-soft"
            >
              <Avatar name={ORGANIZER.name} size={28} tone={ME_TONE} />
            </button>
          </div>
        </header>
      )}

      <main className="scroll-quiet flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-canvas">
        <div
          key={`${tab}-${openId ?? ""}-${submitted}`}
          className={cn(
            "animate-fade @container flex min-w-0 flex-1 flex-col",
            web && "mx-auto w-full max-w-5xl",
            chatOpen && "h-full min-h-0",
            web ? (chatOpen ? "px-6 pb-6" : "px-6 py-6") : !chatOpen && "px-4 py-4"
          )}
        >
          {/* On the web, back is a control on the page rather than the frame. */}
          {web && subOpen && (
            <button
              onClick={goBack}
              className="mb-3 inline-flex shrink-0 items-center gap-1 self-start text-[13px] font-medium text-ink-3 transition-colors hover:text-ink"
            >
              <Icon name="arrow-left" size={15} />
              {TABS.find((t) => t.id === tab)!.title}
            </button>
          )}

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
              <OrganizerForm onSubmitted={() => setSubmitted(true)} />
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

      {/* In-app tab bar, where a mini app puts its navigation. */}
      {!web && (
      <nav
        aria-label="Portal"
        className="shrink-0 border-t border-line bg-surface/95 backdrop-blur"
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
                  "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl py-1 text-[10px] leading-none transition-colors",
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
      )}

      {profileOpen && (
        <AccountSheet web={web} onClose={() => setProfileOpen(false)} onSignOut={onSignOut} />
      )}
    </div>
  );
}

/**
 * What sits behind the avatar: the Grab account the mini app inherited, and
 * who runs the portal. A bottom sheet, because that is where a phone puts
 * something you glance at and dismiss.
 */
function AccountSheet({
  onClose,
  web,
  onSignOut,
}: {
  onClose: () => void;
  web?: boolean;
  onSignOut: () => void;
}) {
  const rows: { icon: IconName; label: string; value: string }[] = [
    { icon: "file", label: "Email", value: ORGANIZER.email },
    { icon: "users", label: "Phone", value: ORGANIZER.phone },
  ];

  return (
    <div
      role="dialog"
      aria-label="Account"
      className={cn(
        "absolute inset-0 z-20 flex flex-col",
        web ? "items-end" : "justify-end"
      )}
    >
      <button
        aria-label="Close account"
        onClick={onClose}
        className={cn(
          "animate-fade absolute inset-0 cursor-default",
          web ? "bg-ink/10" : "bg-ink/35"
        )}
      />

      {/* A sheet on a phone, a menu under the avatar on a desktop. */}
      <div
        className={cn(
          "relative bg-surface pb-5 shadow-float",
          web
            ? "animate-rise mr-3 mt-14 w-[21rem] max-w-[calc(100%-1.5rem)] rounded-2xl border border-line sm:mr-6"
            : "animate-sheet rounded-t-2xl"
        )}
      >
        {!web && (
          <div className="flex justify-center pb-1 pt-2.5">
            <span className="h-1 w-9 rounded-full bg-line" />
          </div>
        )}

        <div className={cn("flex items-center gap-3 px-4 pb-3", web ? "pt-4" : "pt-1.5")}>
         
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

        {!web && <DesktopHandoff />}

        <div className="px-4 pt-3">
          <Button block variant="secondary" icon="log-out" onClick={onSignOut}>
            {web ? "Sign out" : "Sign out of Grab"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * The same portal, in a browser. It belongs here because this is where the
 * account already is, and the one thing worth doing on a phone is taking the
 * address with you.
 */
function DesktopHandoff() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(PORTAL_URL);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <section className="mt-3 px-4">
      <div className="rounded-xl border border-line bg-canvas p-3">
        <div className="flex items-start gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface text-ink-3">
            <Icon name="globe" size={15} />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-ink">Continue on a computer</p>
            <p className="mt-0.5 text-[11px] leading-snug text-ink-3">
              The same portal, your same proposals — signed in as {ORGANIZER.email}.
            </p>
          </div>
        </div>

        {/* Tapping the address opens the browser layout in a new tab right away. */}
        <a
          href={PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-2 text-[11.5px] font-medium text-brand-dark transition-colors hover:bg-brand-soft"
        >
          <span className="min-w-0 truncate">{PORTAL_LINK_HOST}</span>
          <Icon name="external" size={12} className="shrink-0" />
        </a>

        <Button size="sm" variant="secondary" block icon="clipboard" className="mt-2" onClick={copyLink}>
          Copy link
        </Button>

        <p aria-live="polite" className="mt-1.5 flex items-start gap-1.5 text-[11px] text-ink-3">
          {state !== "idle" && (
            <>
              <Icon
                name={state === "failed" ? "info" : "check-circle"}
                size={12}
                className={cn("mt-px shrink-0", state === "failed" ? "text-warn" : "text-brand")}
              />
              {state === "copied"
                ? "Link copied — paste it into a browser on your computer"
                : `Copy did not work — the address is ${PORTAL_LINK_HOST}`}
            </>
          )}
        </p>
      </div>
    </section>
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
