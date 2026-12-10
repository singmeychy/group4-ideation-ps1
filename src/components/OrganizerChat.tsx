import { useOrganizerThreads, GENERAL_THREAD } from "../lib/threads";
import type { Thread } from "../lib/threads";
import ChatThread from "./ChatThread";
import { Avatar, ScreenHeader } from "./ui";
import grabLogo from "../assets/grab-logo.svg";
import { cn } from "../lib/cn";

interface Props {
  /** The thread currently open, or null to show the inbox. */
  openId: string | null;
  onOpen: (id: string) => void;
  onBack: () => void;
  /** Threads the organizer has already read, so replies stop looking new. */
  isUnread: (thread: Thread) => boolean;
}

const when = (t: number) => {
  const d = new Date(t);
  const sameDay = new Date().toDateString() === d.toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
};

/** The Chat tab: an inbox of conversations, then one open thread. */
export default function OrganizerChat({ openId, onOpen, onBack, isUnread }: Props) {
  const threads = useOrganizerThreads();
  // With no proposals yet there is only one conversation — skip the list.
  // One conversation means there is no inbox to come back to: the screen is
  // simply the organizer's chat with Grab.
  const only = threads.length === 1;
  const open = threads.find((t) => t.id === openId) ?? (only ? threads[0] : undefined);

  if (open) {
    return (
      <div className="flex h-full flex-col bg-canvas">
        <ScreenHeader
          title={only ? "Grab Partnership Team" : open.title}
          subtitle={
            only
              ? open.id === GENERAL_THREAD
                ? "Usually replies within a day"
                : `About ${open.title} · Usually replies within a day`
              : "Grab Partnership Team · Usually replies within a day"
          }
          onBack={only ? undefined : onBack}
        />
        <div className="min-h-0 flex-1">
          <ChatThread proposalId={open.id} as="organizer" fill />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <ScreenHeader
        title="Chat"
        subtitle="Your conversations with the Grab partnership team"
      />
      <div className="flex-1 divide-y divide-line">
        {threads.map((t) => (
          <ThreadRow
            key={t.id}
            thread={t}
            unread={isUnread(t)}
            onOpen={() => onOpen(t.id)}
          />
        ))}
      </div>
    </div>
  );
}

function ThreadRow({
  thread: t,
  unread,
  onOpen,
}: {
  thread: Thread;
  unread: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      onClick={onOpen}
      className="flex w-full items-start gap-3 bg-surface px-4 py-3.5 text-left transition-colors hover:bg-brand-soft/40"
    >
      {/* Grab is on the other end of every one of these, so every row wears
          the same face. The title says which conversation it is. */}
      <Avatar
        name="Grab Partnership Team"
        src={grabLogo}
        srcClassName="brightness-0 invert"
        srcWidth={0.66}
        tone="bg-brand"
      />

      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span
            className={cn(
              "truncate text-[13.5px] text-ink",
              unread ? "font-bold" : "font-semibold"
            )}
          >
            {t.title}
          </span>
          {t.last && (
            <span className="tnum shrink-0 text-[10.5px] text-ink-4">
              {when(t.last.time)}
            </span>
          )}
        </span>

        <span className="mt-0.5 block truncate text-[11px] text-ink-4">
          {t.subtitle}
        </span>

        <span className="mt-1 flex items-center gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-[12px]",
              unread ? "font-medium text-ink-2" : "text-ink-3"
            )}
          >
            {t.last
              ? `${t.last.from === "organizer" ? "You: " : ""}${t.last.text}`
              : "No messages yet — say hello."}
          </span>
          {unread && (
            <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="New reply" />
          )}
        </span>
      </span>
    </button>
  );
}
