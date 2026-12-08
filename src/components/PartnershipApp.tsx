import { useMemo, useState } from "react";
import { useProposals } from "../context/proposalStore";
import { useOrganizerThreads, type Thread } from "../lib/threads";
import PartnershipNav, { type PartnershipTab } from "./PartnershipNav";
import PartnershipHome from "./PartnershipHome";
import ProposalTrack from "./ProposalTrack";
import OrganizerProposal from "./OrganizerProposal";
import OrganizerChat from "./OrganizerChat";
import OrganizerForm from "../pages/OrganizerForm";
import Icon from "./Icon";
import { Button } from "./ui";

interface Props {
  /** Leaves the mini app and returns to the Grab super-app home. */
  onExit: () => void;
}

/**
 * The Partnership mini app: a tabbed app inside the Grab super app.
 * The bottom bar is always present; only the Track tab pushes a detail
 * screen over itself.
 */
export default function PartnershipApp({ onExit }: Props) {
  const { proposals } = useProposals();
  const threads = useOrganizerThreads();
  const [tab, setTab] = useState<PartnershipTab>("home");
  const [openId, setOpenId] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  /** Time each thread was last opened, so Grab's replies stop looking new. */
  const [readAt, setReadAt] = useState<Record<string, number>>({});

  const mine = proposals.filter((p) => p.isMine);

  const isUnread = (t: Thread) =>
    t.awaitingMe && (t.last?.time ?? 0) > (readAt[t.id] ?? 0);

  const unread = useMemo(
    () => new Set(threads.filter(isUnread).map((t) => t.id)),
    [threads, readAt]
  );

  function go(next: PartnershipTab) {
    setTab(next);
    setOpenId(null);
    setSubmitted(false);
    // Opening Chat from the bar lands on the inbox, not the last thread read.
    if (next === "chat") setChatId(null);
  }

  /** Jump straight into one conversation from anywhere in the app. */
  function openChat(id: string) {
    setReadAt((r) => ({ ...r, [id]: Date.now() }));
    setChatId(id);
    setTab("chat");
    setOpenId(null);
    setSubmitted(false);
  }

  return (
    <div className="flex h-full flex-col bg-canvas">
      <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {tab === "home" && (
          <PartnershipHome
            onExit={onExit}
            onSubmit={() => go("submit")}
            onTrack={() => go("track")}
          />
        )}

        {tab === "submit" &&
          (submitted ? (
            <SubmittedScreen
              onTrack={() => go("track")}
              onAnother={() => setSubmitted(false)}
            />
          ) : (
            <OrganizerForm onSubmitted={() => setSubmitted(true)} />
          ))}

        {tab === "track" &&
          (openId ? (
            <OrganizerProposal
              proposalId={openId}
              onBack={() => setOpenId(null)}
              onOpenChat={() => openChat(openId)}
              unread={unread.has(openId)}
            />
          ) : (
            <ProposalTrack
              onOpenProposal={setOpenId}
              onOpenChat={openChat}
              onSubmit={() => go("submit")}
              unreadIds={unread}
            />
          ))}

        {tab === "chat" && (
          <OrganizerChat
            openId={chatId}
            onOpen={openChat}
            onBack={() => setChatId(null)}
            isUnread={isUnread}
          />
        )}
      </div>

      <PartnershipNav tab={tab} onChange={go} counts={{ track: mine.length, chat: unread.size }} />
    </div>
  );
}

function SubmittedScreen({
  onTrack,
  onAnother,
}: {
  onTrack: () => void;
  onAnother: () => void;
}) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-6 text-center">
      <div className="animate-rise grid h-16 w-16 place-items-center rounded-full bg-brand-soft text-brand">
        <Icon name="check-circle" size={32} />
      </div>
      <h2 className="mt-4 text-lg font-bold text-ink">Proposal submitted</h2>
      <p className="mt-1.5 max-w-[17rem] text-[12.5px] leading-relaxed text-ink-3">
        The Grab partnership team will review it and reply in your chat.
      </p>
      <div className="mt-5 w-full max-w-[17rem] space-y-2">
        <Button block icon="chart" onClick={onTrack}>
          Track my application
        </Button>
        <Button block variant="secondary" icon="clipboard" onClick={onAnother}>
          Submit another
        </Button>
      </div>
    </div>
  );
}
