import ChatThread from "./ChatThread";
import Icon from "./Icon";
import { Badge, Card, SectionTitle } from "./ui";
import { cn } from "../lib/cn";
import { GENERAL_THREAD, useThreads } from "../lib/threads";

const when = (t: number) => {
  const d = new Date(t);
  const sameDay = new Date().toDateString() === d.toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
};

interface Props {
  threadId: string | null;
  onSelect: (id: string | null) => void;
}

export default function StaffMessages({ threadId, onSelect }: Props) {
  const threads = useThreads();
  const selected = threads.find((t) => t.id === threadId) ?? null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink">Messages</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          Conversations with organizers, and the general inbox for people who
          haven't applied yet.
        </p>
      </div>

      <div className="grid min-w-0 gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        {/* Conversation list */}
        <div className={cn("min-w-0", threadId && "hidden xl:block")}>
          <SectionTitle hint={`${threads.length} threads`}>Inbox</SectionTitle>
          <Card className="divide-y divide-line overflow-hidden">
            {threads.map((t) => {
              const active = t.id === threadId;
              const general = t.id === GENERAL_THREAD;
              return (
                <button
                  key={t.id}
                  onClick={() => onSelect(t.id)}
                  className={cn(
                    "flex w-full items-start gap-3 p-3.5 text-left transition-colors",
                    active ? "bg-brand-soft" : "hover:bg-canvas"
                  )}
                >
                  <span
                    className={cn(
                      "grid h-9 w-9 shrink-0 place-items-center rounded-full",
                      general
                        ? "bg-muted-soft text-ink-3"
                        : "bg-brand-soft text-brand-dark"
                    )}
                  >
                    <Icon name={general ? "chat" : "users"} size={17} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-ink">
                        {t.title}
                      </span>
                      {t.last && (
                        <span className="tnum shrink-0 text-[10.5px] text-ink-4">
                          {when(t.last.time)}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-ink-3">
                      {t.last
                        ? `${t.last.from === "staff" ? "You: " : ""}${t.last.text}`
                        : "No messages yet"}
                    </span>
                  </span>
                </button>
              );
            })}
          </Card>
        </div>

        {/* Selected conversation */}
        <div className={cn(!threadId && "hidden xl:block")}>
          {threadId && (
            <button
              onClick={() => onSelect(null)}
              className="mb-3 flex items-center gap-1 text-[13px] font-semibold text-brand-dark xl:hidden"
            >
              <Icon name="arrow-left" size={15} />
              Back to inbox
            </button>
          )}

          {selected ? (
            <div className="space-y-3">
              <Card className="flex items-center gap-3 p-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-dark">
                  <Icon
                    name={selected.id === GENERAL_THREAD ? "chat" : "users"}
                    size={19}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold text-ink">
                    {selected.title}
                  </p>
                  <p className="truncate text-[11.5px] text-ink-3">
                    {selected.subtitle}
                  </p>
                </div>
                <Badge tone="muted">
                  {selected.count} message{selected.count === 1 ? "" : "s"}
                </Badge>
              </Card>

              <ChatThread key={selected.id} proposalId={selected.id} as="staff" tall />
            </div>
          ) : (
            <Card className="flex min-h-[320px] flex-col items-center justify-center border-dashed px-6 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-muted-soft text-ink-4">
                <Icon name="chat" size={22} />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink-2">
                Pick a conversation
              </p>
              <p className="mt-1 max-w-xs text-[12px] text-ink-4">
                Every proposal has its own thread with the organizer.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
