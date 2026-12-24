import { useOrganizerThreads, GENERAL_THREAD } from "@/features/messages/threads";
import type { Thread } from "@/features/messages/threads";
import ChatThread from "@/features/messages/ChatThread";
import Icon from "@/shared/ui/Icon";
import { Avatar } from "@/shared/ui/ui";
import grabLogo from "@/assets/grab-logo.svg";
import { cn } from "@/shared/ui/cn";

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
 * Messages.
 *
 * On a phone it is one screen at a time: the inbox, or the open thread
 * filling the screen, with the way back in the app's header.
 *
 * From `md` up it is the two-pane mailbox a desktop expects — the inbox kept
 * on the left, the conversation on the right. Nothing has to be closed to
 * see what else arrived, there is no back step for a mouse to make, and the
 * conversation gets the width instead of leaving half the window blank.
 */
export default function OrganizerChat({ openId, onOpen, isUnread }: Props) {
  const threads = useOrganizerThreads();
  const open = threads.find((t) => t.id === openId) ?? null;

  const inbox = (
    <div className="divide-y divide-line">
      {threads.map((t) => (
        <ThreadRow
          key={t.id}
          thread={t}
          active={t.id === openId}
          unread={isUnread(t)}
          onOpen={() => onOpen(t.id)}
        />
      ))}
    </div>
  );

  return (
    <>
      {/* A phone: whichever of the two is the screen right now. */}
      <div className="flex min-h-0 w-full flex-1 flex-col md:hidden">
        {open ? (
          <div className="flex min-h-0 w-full flex-1 flex-col">
            <p className="shrink-0 bg-canvas px-4 pt-2.5 text-center text-[11px] text-ink-4">
              Grab Partnership Team
              {open.id !== GENERAL_THREAD && ` · ${open.subtitle}`}
            </p>
            <ChatThread proposalId={open.id} as="organizer" fill />
          </div>
        ) : (
          <div className="overflow-hidden rounded-card border border-line bg-surface">
            {inbox}
          </div>
        )}
      </div>

      {/* A desktop: both at once, in one panel. */}
      <div className="hidden min-h-0 w-full flex-1 overflow-hidden rounded-card border border-line bg-surface shadow-soft md:flex">
        <div className="scroll-quiet w-[17.5rem] shrink-0 overflow-y-auto border-r border-line lg:w-[20rem]">
          {inbox}
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-canvas">
          {open ? (
            <>
              {/* The app header names the tab, so the pane names the thread. */}
              <div className="flex shrink-0 items-center gap-2.5 border-b border-line bg-surface px-4 py-2.5">
                <Avatar
                  name="Grab Partnership Team"
                  src={grabLogo}
                  srcClassName="brightness-0 invert"
                  srcWidth={0.66}
                  tone="bg-brand"
                  size={30}
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[13.5px] font-medium text-ink">{open.title}</p>
                  <p className="truncate text-[11.5px] text-ink-3">
                    Grab Partnership Team
                    {open.id !== GENERAL_THREAD && ` · ${open.subtitle}`}
                  </p>
                </div>
              </div>
              <ChatThread proposalId={open.id} as="organizer" fill />
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-muted-soft text-ink-4">
                <Icon name="chat" size={22} />
              </span>
              <p className="mt-3 text-sm font-medium text-ink-2">Pick a conversation</p>
              <p className="mt-1 max-w-[18rem] text-xs text-ink-4">
                Every proposal has its own thread with the Grab Partnership Team.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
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
      aria-current={active ? "true" : undefined}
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
          <span className="truncate text-[14px] font-medium text-ink">{t.title}</span>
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
