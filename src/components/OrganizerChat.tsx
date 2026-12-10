import { useOrganizerThreads, GENERAL_THREAD } from "../lib/threads";
import type { Thread } from "../lib/threads";
import ChatThread from "./ChatThread";
import { Avatar, Card, EmptyState } from "./ui";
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

/** Messages: every conversation with Grab, inbox beside the open thread. */
export default function OrganizerChat({ openId, onOpen, isUnread }: Props) {
  const threads = useOrganizerThreads();
  const open = threads.find((t) => t.id === openId) ?? null;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-ink">Messages</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          Your conversations with the Grab partnership team. Usually replies within a day.
        </p>
      </div>

      <div className="grid min-w-0 gap-4 md:grid-cols-[300px_minmax(0,1fr)]">
        <Card className={cn("divide-y divide-line overflow-hidden", open && "hidden md:block")}>
          {threads.map((t) => (
            <ThreadRow
              key={t.id}
              thread={t}
              active={t.id === openId}
              unread={isUnread(t)}
              onOpen={() => onOpen(t.id)}
            />
          ))}
        </Card>

        <div className={cn("min-w-0", !open && "hidden md:block")}>
          {open ? (
            <div className="flex h-[min(620px,calc(100dvh-260px))] min-h-[380px] flex-col overflow-hidden rounded-card border border-line bg-surface shadow-soft">
              <div className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3">
                <button
                  onClick={() => onOpen("")}
                  className="text-[12.5px] font-semibold text-ink-3 hover:text-ink md:hidden"
                >
                  ← Inbox
                </button>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-ink">{open.title}</p>
                  <p className="truncate text-[11.5px] text-ink-3">
                    {open.id === GENERAL_THREAD
                      ? "Grab Partnership Team"
                      : `Grab Partnership Team · ${open.subtitle}`}
                  </p>
                </div>
              </div>
              <div className="min-h-0 flex-1">
                <ChatThread proposalId={open.id} as="organizer" fill />
              </div>
            </div>
          ) : (
            <Card>
              <EmptyState icon="chat" title="Pick a conversation">
                Each proposal has its own thread with Grab.
              </EmptyState>
            </Card>
          )}
        </div>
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
          <span className={cn("truncate text-[13.5px] text-ink", unread ? "font-bold" : "font-semibold")}>
            {t.title}
          </span>
          {t.last && <span className="tnum shrink-0 text-[10.5px] text-ink-4">{when(t.last.time)}</span>}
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
