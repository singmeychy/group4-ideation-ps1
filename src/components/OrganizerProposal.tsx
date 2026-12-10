import { useState } from "react";
import type { ReactNode } from "react";
import { useProposals } from "../context/proposalStore";
import { formatDates } from "../lib/dates";
import { organizerStatus } from "../lib/status";
import { CADENCES } from "../lib/partner";
import Icon from "./Icon";
import { Badge, Button, Card, Meter, ScreenHeader, SectionTitle } from "./ui";
import type { IconName } from "./Icon";
import { cn } from "../lib/cn";

interface Props {
  proposalId: string;
  onBack: () => void;
  onOpenChat: () => void;
  /** Grab replied and the organizer hasn't opened the thread since. */
  unread: boolean;
}

export default function OrganizerProposal({ proposalId, onBack }: Props) {
  const { proposals } = useProposals();
  const p = proposals.find((x) => x.id === proposalId);
  if (!p) return null;

  const s = organizerStatus[p.status];
  const nextStep = {
    new: "Grab is reviewing your proposal. You'll hear back here.",
    negotiating: "Grab wants to discuss the details — open the chat and reply.",
    approved: p.promo
      ? "You're all set — share your code with guests and watch redemptions here."
      : "Approved! Grab is preparing your promo codes — they appear here.",
    rejected: "Not selected this time. You can submit another event any time.",
  }[p.status];

  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <ScreenHeader
        title={p.eventName}
        subtitle={formatDates(p.date, p.endDate)}
        onBack={onBack}
        right={<Badge tone={s.tone}>{s.label}</Badge>}
      />

      <div className="flex-1 space-y-5 px-4 py-4">
        {/* What happens next — the one thing the organizer wants to know */}
        <div className="flex gap-2.5 rounded-card border border-brand-line bg-brand-soft p-3.5">
          <Icon name="sparkle" size={16} className="mt-px shrink-0 text-brand-dark" />
          <p className="text-[12.5px] leading-snug text-ink-2">{nextStep}</p>
        </div>

        {/* The codes are Grab's to issue, so there is nothing to press
            here — only the wait, stated plainly. */}
        {p.status === "approved" && !p.promo && (
          <div className="flex items-center gap-2.5 rounded-card border border-line bg-surface p-3.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted-soft text-ink-3">
              <Icon name="ticket" size={18} />
            </span>
            <p className="text-[12.5px] leading-snug text-ink-2">
              The Grab team is setting up your promo codes. They show up here
              as soon as they are issued.
            </p>
          </div>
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
          <Card className="divide-y divide-line overflow-hidden">
            {/* The two numbers the whole deal turns on, read first */}
            <div className="grid grid-cols-2 divide-x divide-line">
              <Stat
                icon="users"
                value={p.audienceSize.toLocaleString()}
                label="Guests expected"
              />
              <Stat
                icon="ticket"
                value={p.codesNeeded.toLocaleString()}
                label="Codes requested"
              />
            </div>

            <div className="space-y-2 p-3.5">
              <Fact icon="location">{p.location}</Fact>
              <Fact icon="calendar">
                Runs {CADENCES[p.cadence].label.toLowerCase()}
              </Fact>
            </div>

            {/* Both sides of the trade, one chip each instead of a comma
                run-on, so either list can be read at a glance. */}
            <ChipList
              title="You asked Grab for"
              text={p.keyAsk}
              tone="bg-brand-soft text-brand-dark border-brand-line"
            />
            <ChipList
              title="You offer in return"
              text={p.inReturn}
              extra={p.boothSpot ? `Booth at ${p.boothSpot.toLowerCase()}` : undefined}
              tone="bg-canvas text-ink-2 border-line"
            />
          </Card>
        </section>

        {/* The conversation lives in the Chat tab — this is the way in */}
      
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

/** One headline number, for the facts the whole proposal turns on. */
function Stat({
  icon,
  value,
  label,
}: {
  icon: IconName;
  value: string;
  label: string;
}) {
  return (
    <div className="p-3.5">
      <p className="tnum text-xl font-extrabold leading-none text-ink">{value}</p>
      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-3">
        <Icon name={icon} size={12} />
        {label}
      </p>
    </div>
  );
}

/** A plain line of context — no label, because the icon is the label. */
function Fact({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-[13px] text-ink-2">
      <Icon name={icon} size={13} className="shrink-0 text-ink-4" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

/**
 * The form stores these as "A, B — free-text note". The items become chips;
 * the note keeps its own line, because it is a sentence, not a tag.
 */
function ChipList({
  title,
  text,
  extra,
  tone,
}: {
  title: string;
  text: string;
  extra?: string;
  tone: string;
}) {
  const [list = "", note] = text.split(" — ");
  const items = list.split(", ").map((t) => t.trim()).filter(Boolean);
  if (extra) {
    // "Grab booth" and "Booth at entrance" are one chip, not two.
    const booth = items.findIndex((i) => /booth/i.test(i));
    if (booth === -1) items.push(extra);
    else items[booth] = extra;
  }

  return (
    <div className="p-3.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-4">
        {title}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <span
            key={item}
            className={cn("rounded-full border px-2.5 py-1 text-[12px]", tone)}
          >
            {item}
          </span>
        ))}
      </div>
      {note && <p className="mt-2 text-[12.5px] leading-snug text-ink-2">{note}</p>}
    </div>
  );
}
