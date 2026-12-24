import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useProposals } from "@/store/proposalStore";
import type { Sender } from "@/types/message";
import Icon from "@/shared/ui/Icon";
import { Avatar } from "@/shared/ui/ui";
import grabLogo from "@/assets/grab-logo.svg";
import { organizerName } from "@/shared/domain/partner";
import { cn } from "@/shared/ui/cn";

interface Props {
  proposalId: string;
  as: Sender;
  tall?: boolean;
  /** Stretch to the height of the parent instead of using a fixed height. */
  fill?: boolean;
  /**
   * Ready lines to send, shown right above the input where a reply is
   * actually being written rather than on a different screen.
   */
  quickReplies?: ReactNode;
}

const time = (t: number) =>
  new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function ChatThread({ proposalId, as, tall, fill, quickReplies }: Props) {
  const { messages, proposals, dispatch } = useProposals();
  const [text, setText] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  const thread = messages.filter((m) => m.proposalId === proposalId);

  // Who is on the other end. The general inbox has no proposal behind it,
  // so the organizer there is someone who has not applied yet.
  const proposal = proposals.find((p) => p.id === proposalId);
  const organizer = proposal ? organizerName(proposal.contactEmail) : "";

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [thread.length]);

  function send() {
    const trimmed = text.trim();
    if (!trimmed) return;
    dispatch({ type: "sendMessage", proposalId, from: as, text: trimmed });
    setText("");
  }

  return (
    <div
      className={cn(
        "overflow-hidden border-line bg-surface",
        fill
          ? "flex h-full min-h-0 flex-col"
          : "rounded-card border shadow-soft"
      )}
    >
      <div
        ref={boxRef}
        className={cn(
          "scroll-quiet space-y-2.5 overflow-y-auto bg-canvas px-3 py-3.5",
          fill ? "min-h-0 flex-1" : tall ? "h-[400px]" : "h-60"
        )}
      >
        {thread.length === 0 && (
          <p className="mt-8 text-center text-[12px] text-ink-4">
            No messages yet — say hello.
          </p>
        )}

        {thread.map((m, i) => {
          const mine = m.from === as;
          // Only the first of a run carries the picture; the rest keep the
          // indent so the column of bubbles still lines up.
          const first = thread[i - 1]?.from !== m.from;
          return (
            <div
              key={m.id}
              className={cn(
                "flex animate-fade items-end gap-2",
                mine ? "justify-end" : "justify-start"
              )}
            >
              {!mine &&
                (first ? (
                  <SenderPic from={m.from} organizer={organizer} />
                ) : (
                  <span className="w-7 shrink-0" />
                ))}
              <div
                className={cn(
                  "max-w-[82%] px-3 py-2 text-[13px] leading-snug shadow-soft",
                  mine
                    ? "rounded-2xl rounded-br-md bg-brand text-white"
                    : "rounded-2xl rounded-bl-md border border-line bg-surface text-ink"
                )}
              >
                {/* Offers arrive as several paragraphs and bullet lists. */}
                <p className="whitespace-pre-line">{m.text}</p>
                <p
                  className={cn(
                    "tnum mt-1 text-[11px]",
                    mine ? "text-white/70" : "text-ink-4"
                  )}
                >
                  {time(m.time)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {quickReplies && (
        <div className="shrink-0 border-t border-line px-2.5 pt-2.5">{quickReplies}</div>
      )}

      <div
        className={cn(
          "flex shrink-0 items-center gap-2 p-2.5",
          !quickReplies && "border-t border-line"
        )}
      >
        <input
          className="h-10 flex-1 rounded-full border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand focus:bg-surface"
          placeholder="Type a message"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
        />
        <button
          onClick={send}
          disabled={!text.trim()}
          aria-label="Send message"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white transition-colors hover:bg-brand-dark disabled:bg-[#d7ddda] disabled:text-ink-4"
        >
          <Icon name="send" size={17} />
        </button>
      </div>
    </div>
  );
}

/**
 * The other party's picture. Grab is a team rather than a person, so it
 * keeps its mark instead of initials.
 */
function SenderPic({ from, organizer }: { from: Sender; organizer: string }) {
  if (from === "staff") {
    return (
      <Avatar
        name="Grab Partnership Team"
        src={grabLogo}
        srcClassName="brightness-0 invert"
        srcWidth={0.66}
        tone="bg-brand"
        size={30}
      />
    );
  }
  return organizer ? (
    <Avatar name={organizer} size={28} />
  ) : (
    <Avatar name="Organizer" icon="users" tone="bg-muted-soft text-ink-3" size={28} />
  );
}
