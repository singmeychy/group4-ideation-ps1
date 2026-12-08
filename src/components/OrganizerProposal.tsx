import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import { organizerStatus } from "../lib/status";
import { CADENCES } from "../lib/partner";
import Icon from "./Icon";
import { Badge, Button, Card, DataPoint, Meter, ScreenHeader, SectionTitle } from "./ui";

interface Props {
  proposalId: string;
  onBack: () => void;
  onOpenChat: () => void;
  /** Grab replied and the organizer hasn't opened the thread since. */
  unread: boolean;
}

export default function OrganizerProposal({
  proposalId,
  onBack,
  onOpenChat,
  unread,
}: Props) {
  const { proposals, messages, dispatch } = useProposals();
  const p = proposals.find((x) => x.id === proposalId);
  if (!p) return null;

  const thread = messages.filter((m) => m.proposalId === p.id);
  const last = thread[thread.length - 1];

  const s = organizerStatus[p.status];
  const nextStep = {
    new: "Grab is reviewing your proposal. You'll hear back here.",
    negotiating: "Grab wants to discuss the details — open the chat and reply.",
    approved: p.promo
      ? "You're all set — share your code with guests and watch redemptions here."
      : "Approved! Claim your promo codes and share them with your guests.",
    rejected: "Not selected this time. You can submit another event any time.",
  }[p.status];

  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <ScreenHeader
        title={p.eventName}
        subtitle={p.date}
        onBack={onBack}
        right={<Badge tone={s.tone}>{s.label}</Badge>}
      />

      <div className="flex-1 space-y-5 px-4 py-4">
        {/* What happens next — the one thing the organizer wants to know */}
        <div className="flex gap-2.5 rounded-card border border-brand-line bg-brand-soft p-3.5">
          <Icon name="sparkle" size={16} className="mt-px shrink-0 text-brand-dark" />
          <p className="text-[12.5px] leading-snug text-ink-2">{nextStep}</p>
        </div>

        {/* Promo code */}
        {p.status === "approved" && !p.promo && (
          <Button
            block
            size="lg"
            icon="ticket"
            onClick={() => dispatch({ type: "claimPromo", id: p.id })}
          >
            Claim promo codes
          </Button>
        )}

        {p.promo && (
          <section>
            <SectionTitle>Your promo code</SectionTitle>
            <Card className="p-4">
              <div className="rounded-xl border-2 border-dashed border-brand-line bg-brand-soft py-4 text-center">
                <p className="text-[11px] font-medium uppercase tracking-wide text-ink-3">
                  Share with your guests
                </p>
                <p className="tnum mt-1 text-2xl font-extrabold tracking-[0.15em] text-brand-dark">
                  {p.promo.code}
                </p>
                <p className="mt-1 text-[12.5px] text-ink-2">{p.promo.discount}</p>
              </div>
              <CopyCode code={p.promo.code} />
              <div className="mt-3.5">
                <div className="mb-1.5 flex items-baseline justify-between text-[11.5px]">
                  <span className="text-ink-3">Codes redeemed</span>
                  <span className="tnum font-semibold text-ink">
                    {p.promo.redeemed} / {p.promo.quantity}
                  </span>
                </div>
                <Meter value={(p.promo.redeemed / p.promo.quantity) * 100} />
              </div>
            </Card>
          </section>
        )}

        {/* Submitted details */}
        <section>
          <SectionTitle>What you submitted</SectionTitle>
          <Card className="grid grid-cols-2 gap-x-3 gap-y-3.5 p-3.5">
            <DataPoint
              icon="users"
              label="Guests"
              value={p.audienceSize.toLocaleString()}
            />
            <DataPoint
              icon="ticket"
              label="Codes asked"
              value={p.codesNeeded.toLocaleString()}
            />
            <DataPoint className="col-span-2" icon="location" label="Location" value={p.location} />
            <DataPoint
              className="col-span-2"
              icon="users"
              label="Audience"
              value={p.audienceType || "Not specified"}
            />
            <DataPoint
              className="col-span-2"
              icon="ticket"
              label="Your ask"
              value={p.keyAsk}
            />
            <DataPoint
              className="col-span-2"
              icon="handshake"
              label="You offer"
              value={
                p.boothSpot ? `${p.inReturn} · booth at ${p.boothSpot.toLowerCase()}` : p.inReturn
              }
            />
            <DataPoint
              className="col-span-2"
              icon="calendar"
              label="You run events"
              value={CADENCES[p.cadence].label}
            />
          </Card>
        </section>

        {/* The conversation lives in the Chat tab — this is the way in */}
        <section>
          <SectionTitle>Chat with Grab</SectionTitle>
          <button
            onClick={onOpenChat}
            className="flex w-full items-center gap-3 rounded-card border border-line bg-surface p-3.5 text-left shadow-soft transition-colors hover:border-brand-line hover:bg-brand-soft/30"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-dark">
              <Icon name="chat" size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="text-[13px] font-semibold text-ink">
                  Grab Partnership Team
                </span>
                {unread && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-brand"
                    aria-label="New reply"
                  />
                )}
              </span>
              <span className="mt-0.5 block truncate text-[12px] text-ink-3">
                {last
                  ? `${last.from === "organizer" ? "You: " : ""}${last.text}`
                  : "No messages yet — say hello."}
              </span>
            </span>
            <Icon name="arrow-right" size={15} className="shrink-0 text-ink-4" />
          </button>
        </section>
      </div>
    </div>
  );
}

/** Copying beats retyping a code by hand, and confirms it worked. */
function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const ok = (await writeClipboard(code)) || selectFallback(code);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <Button
      block
      variant="secondary"
      className="mt-3"
      icon={copied ? "check" : "clipboard"}
      onClick={copy}
    >
      {copied ? "Code copied" : "Copy code"}
    </Button>
  );
}

/** The modern path: only available on a secure origin, and can be denied. */
async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The old path, for webviews and plain-http origins where the above fails. */
function selectFallback(text: string) {
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
  }
}
