import { useState } from "react";
import ChatThread from "./ChatThread";
import Icon from "./Icon";
import { Avatar, Badge, Card, SectionTitle } from "./ui";
import { cn } from "../lib/cn";
import { GENERAL_THREAD, useThreads } from "../lib/threads";
import { counterAsks, organizerName } from "../lib/partner";
import { useProposals } from "../context/proposalStore";
import type { Proposal } from "../types/proposal";
import { inReview } from "../lib/status";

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
  const { proposals, messages } = useProposals();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  // Matches the event, the organizer's email, or anything said in the thread.
  const shown = q
    ? threads.filter(
        (t) =>
          `${t.title} ${t.subtitle}`.toLowerCase().includes(q) ||
          messages.some((m) => m.proposalId === t.id && m.text.toLowerCase().includes(q))
      )
    : threads;
  const selected = threads.find((t) => t.id === threadId) ?? null;
  // The general inbox has no proposal behind it, so it has nothing to ask for.
  const proposal = proposals.find((p) => p.id === threadId) ?? null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-medium text-ink">Messages</h2>
      </div>

      <div className="grid min-w-0 gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        {/* Conversation list */}
        <div className={cn("min-w-0", threadId && "hidden xl:block")}>
          <SectionTitle>Inbox</SectionTitle>
          <label className="relative mb-3 block">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-4"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search messages"
              className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand"
            />
          </label>
          <Card className="divide-y divide-line overflow-hidden">
            {shown.length === 0 && (
              <p className="p-6 text-center text-[13px] text-ink-3">No messages match</p>
            )}
            {shown.map((t) => {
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
                  {general ? (
                    <Avatar
                      name="General inquiries"
                      icon="chat"
                      tone="bg-muted-soft text-ink-3"
                      size={36}
                    />
                  ) : (
                    <Avatar name={organizerName(t.subtitle)} size={36} />
                  )}

                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13px] font-medium text-ink">
                        {t.title}
                      </span>
                      {t.last && (
                        <span className="tnum shrink-0 text-[11px] text-ink-4">
                          {when(t.last.time)}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-ink-3">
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
        <div className={cn("min-w-0", !threadId && "hidden xl:block")}>
          {threadId && (
            <button
              onClick={() => onSelect(null)}
              className="mb-3 flex items-center gap-1 text-[13px] font-medium text-brand-dark xl:hidden"
            >
              <Icon name="arrow-left" size={15} />
              Back to inbox
            </button>
          )}

          {selected ? (
            <div className="space-y-3">
              <Card className="flex items-center gap-3 p-3.5">
                {selected.id === GENERAL_THREAD ? (
                  <Avatar
                    name="General inquiries"
                    icon="chat"
                    tone="bg-muted-soft text-ink-3"
                  />
                ) : (
                  <Avatar name={organizerName(selected.subtitle)} />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-ink">
                    {selected.title}
                  </p>
                  <p className="truncate text-[12px] text-ink-3">
                    {selected.subtitle}
                  </p>
                </div>
                <Badge tone="muted">
                  {selected.count} message{selected.count === 1 ? "" : "s"}
                </Badge>
              </Card>

              <ChatThread
                key={selected.id}
                proposalId={selected.id}
                as="staff"
                tall
                quickReplies={proposal && <CounterAskBar proposal={proposal} />}
              />
            </div>
          ) : (
            <Card className="flex min-h-[320px] flex-col items-center justify-center border-dashed px-6 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-muted-soft text-ink-4">
                <Icon name="chat" size={22} />
              </span>
              <p className="mt-3 text-sm font-medium text-ink-2">
                Pick a conversation
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- CounterAskBar */

/**
 * "What can Grab ask for in return?" — the gaps in an offer, turned into
 * ready lines. They sit above the input, where the reply is being written,
 * rather than on the review screen where there is nothing to send them to.
 */
function CounterAskBar({ proposal }: { proposal: Proposal }) {
  const { dispatch } = useProposals();
  const asks = counterAsks(proposal);

  // Asks shape the offer, so they only help while one is being put together.
  if (!inReview(proposal.status) || asks.length === 0) return null;

  /** Sends the line, and opens the review if nobody had yet. */
  function send(text: string) {
    dispatch({ type: "sendMessage", proposalId: proposal.id, from: "staff", text });
    dispatch({ type: "startReview", id: proposal.id });
  }

  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-[11px] font-medium text-ink-4">
        Ask for
      </span>
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)]">
        {asks.map((a) => (
          <button
            key={a.label}
            onClick={() => send(a.message)}
            title={a.message}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-2 transition-colors hover:border-brand-line hover:bg-brand-soft hover:text-brand-dark"
          >
            <Icon name="send" size={11} />
            {a.label}
          </button>
        ))}
      </div>
    </div>
  );
}
