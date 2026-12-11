import { useOrganizerThreads, GENERAL_THREAD } from "../lib/threads";
import type { Thread } from "../lib/threads";
import ChatThread from "./ChatThread";
import { Avatar } from "./ui";
import grabLogo from "../assets/grab-logo.svg";
import { cn } from "../lib/cn";

interface Props {
  /** The thread currently open, or null to show the inbox alone on a phone. */
  openId: string | null;
  onOpen: (id: string) => void;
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

/**
 * Messages, the way a phone does it: the inbox, or the open thread filling
 * the screen. Who the thread is with and the way back are the mini app's
 * header, so neither is repeated here.
 */
export default function OrganizerChat({ openId, onOpen, isUnread }: Props) {
  const threads = useOrganizerThreads();
  const open = threads.find((t) => t.id === openId) ?? null;

  if (open) {
    return (
      // Edge to edge on a phone, where a conversation is the whole screen;
      // a panel once there is room around it.
      <div className="flex min-h-0 w-full flex-1 flex-col @3xl:mx-auto @3xl:max-w-3xl @3xl:overflow-hidden @3xl:rounded-card @3xl:border @3xl:border-line @3xl:bg-surface @3xl:shadow-soft">
        {/* The header carries the event name; this says who is on the other end. */}
        <p className="shrink-0 bg-canvas px-4 pt-2.5 text-center text-[11px] text-ink-4">
          Grab Partnership Team
          {open.id !== GENERAL_THREAD && ` · ${open.subtitle}`}
        </p>
        <ChatThread proposalId={open.id} as="organizer" fill />
      </div>
    );
  }

  return (
    <div className="min-w-0 @3xl:mx-auto @3xl:w-full @3xl:max-w-3xl">
      <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {threads.map((t) => (
          <ThreadRow
            key={t.id}
            thread={t}
            active={false}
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
  active,
  unread,
  onOpen,
}: {
  thread: Thread;
  active: boolean;
  unread: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      onClick={onOpen}
      className={cn(
        "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors",
        active ? "bg-brand-soft" : "bg-surface hover:bg-brand-soft/40"
      )}
    >
      <Avatar
        name="Grab Partnership Team"
        src={grabLogo}
        srcClassName="brightness-0 invert"
        srcWidth={0.66}
        tone="bg-brand"
        size={36}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={cn("truncate text-[14px] text-ink", unread ? "font-medium" : "font-medium")}>
            {t.title}
          </span>
          {t.last && <span className="tnum shrink-0 text-[11px] text-ink-4">{when(t.last.time)}</span>}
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
          {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="New reply" />}
        </span>
      </span>
    </button>
  );
}
