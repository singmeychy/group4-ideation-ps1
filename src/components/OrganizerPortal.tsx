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
import { Button } from "./ui";
import grabLogo from "../assets/grab-logo.svg";
import { cn } from "../lib/cn";

export type PortalTab = "home" | "new" | "mine" | "messages";

const TABS: { id: PortalTab; label: string; icon: IconName }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "new", label: "New proposal", icon: "clipboard" },
  { id: "mine", label: "My proposals", icon: "chart" },
  { id: "messages", label: "Messages", icon: "chat" },
];

/**
 * The Grab Event Partner Portal: a third-party web portal, operated by
 * EventDesk, opened from the Grab app but just as reachable on the web. It is
 * a responsive page with a top nav — no app chrome, no codes, no Grab APIs.
 */
export default function OrganizerPortal({ onBackToApp }: { onBackToApp: () => void }) {
  const { proposals } = useProposals();
  const threads = useOrganizerThreads();
  const [tab, setTab] = useState<PortalTab>("home");
  const [openId, setOpenId] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  /** When each thread was last opened, so Grab's replies stop looking new. */
  const [readAt, setReadAt] = useState<Record<string, number>>({});

  const mine = proposals.filter((p) => p.isMine);
  const needsAction = mine.filter((p) => organizerProgress(p.status).action).length;

  const isUnread = (t: Thread) => t.awaitingMe && (t.last?.time ?? 0) > (readAt[t.id] ?? 0);
  const unread = threads.filter(isUnread).length;

  function go(next: PortalTab) {
    setTab(next);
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

  return (
    <div className="flex h-full flex-col bg-canvas">
      {/* Opened from the Grab app — but it is a website, and says so. */}
      <div className="shrink-0 bg-[#10231a] text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-1.5 text-[11.5px] sm:px-6">
          <button
            onClick={onBackToApp}
            className="inline-flex items-center gap-1 font-semibold text-white/90 hover:text-white"
          >
            <Icon name="arrow-left" size={13} />
            Back to Grab app
          </button>
          <span className="ml-auto inline-flex items-center gap-1.5 text-white/75">
            <Icon name="globe" size={12} />
            Also available at eventdesk.com
          </span>
        </div>
      </div>

      <header className="shrink-0 border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex items-center gap-3 pb-2 pt-3">
            <img src={grabLogo} alt="Grab" className="h-[18px] w-auto shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[14px] font-bold text-ink">Event Partner Portal</p>
              <p className="truncate text-[11px] text-ink-3">operated by EventDesk</p>
            </div>
            <span className="ml-auto hidden items-center gap-2 rounded-full border border-line px-2.5 py-1 text-[12px] text-ink-2 sm:inline-flex">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-info-soft text-[10px] font-bold text-info">
                BS
              </span>
              Brightstage Events
            </span>
          </div>

          <nav aria-label="Portal" className="no-scrollbar -mb-px flex gap-1 overflow-x-auto">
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
                  {t.label}
                  {!!count && (
                    <span className="tnum grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="scroll-quiet min-h-0 flex-1 overflow-y-auto">
        <div key={`${tab}-${openId ?? ""}-${submitted}`} className="animate-fade mx-auto max-w-6xl px-4 py-5 sm:px-6">
          {tab === "home" && (
            <PortalHome onNew={() => go("new")} onOpenProposal={openProposal} />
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
                onBack={() => setOpenId(null)}
                onOpenChat={() => openChat(openId)}
              />
            ) : (
              <ProposalTrack onOpenProposal={openProposal} onNew={() => go("new")} />
            ))}

          {tab === "messages" && (
            <OrganizerChat openId={chatId} onOpen={openChat} isUnread={isUnread} />
          )}
        </div>

        <footer className="mx-auto max-w-6xl px-4 pb-6 pt-2 text-[11px] text-ink-4 sm:px-6">
          Grab Event Partner Portal · operated by EventDesk on behalf of Grab · eventdesk.com
          (prototype — all data is mock)
        </footer>
      </main>
    </div>
  );
}

function Submitted({ onMine, onAnother }: { onMine: () => void; onAnother: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-12 text-center">
      <div className="animate-rise grid h-16 w-16 place-items-center rounded-full bg-brand-soft text-brand">
        <Icon name="check-circle" size={32} />
      </div>
      <h2 className="mt-4 text-lg font-bold text-ink">Proposal submitted</h2>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-ink-3">
        The Grab partnership team will review it and send you an offer here. You can accept it or
        propose changes.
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
