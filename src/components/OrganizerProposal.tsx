import { useState } from "react";
import type { ReactNode } from "react";
import { useProposals } from "../context/proposalStore";
import type { Proposal } from "../types/proposal";
import { formatDates, formatDay } from "../lib/dates";
import { organizerProgress, organizerStatus, reachedAt } from "../lib/status";
import { CADENCES, organizerDisplay, proposalRef } from "../lib/partner";
import Icon, { type IconName } from "./Icon";
import { Badge, Button, Card, Collapsible, SectionTitle } from "./ui";
import { inputClass } from "../lib/styles";
import OfferSummary from "./OfferSummary";
import AgreementView, { SignedBadge } from "./AgreementView";
import { Timeline } from "./ProposalTrack";
import { cn } from "../lib/cn";

interface Props {
  proposalId: string;
  onBack: () => void;
  onOpenChat: () => void;
}

/**
 * One proposal, from the organizer's side: where it stands, and — when Grab
 * is waiting on them — the offer to accept or counter, or the agreement to
 * sign. Grab's internal approval never appears; it reads "Grab is finalising".
 */
export default function OrganizerProposal({ proposalId, onBack, onOpenChat }: Props) {
  const { proposals } = useProposals();
  const p = proposals.find((x) => x.id === proposalId);
  if (!p) return null;

  const s = organizerStatus[p.status];
  const progress = organizerProgress(p.status);

  return (
    <div className="space-y-5">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-ink-3 hover:text-ink"
      >
        <Icon name="arrow-left" size={15} />
        My proposals
      </button>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-bold leading-tight text-ink">{p.eventName}</h2>
            <p className="mt-1 text-[12.5px] text-ink-3">
              {formatDates(p.date, p.endDate)} · {p.location} · {proposalRef(p.id)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {p.agreement?.signedAt && <SignedBadge agreement={p.agreement} />}
            {!p.agreement?.signedAt && <Badge tone={s.tone}>{s.label}</Badge>}
          </div>
        </div>
        <Timeline progress={progress} />
      </Card>

      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <StagePanel proposal={p} onOpenChat={onOpenChat} />
        </div>

        <aside className="min-w-0 space-y-5">
          <Submitted proposal={p} />
          <Button block variant="secondary" icon="chat" onClick={onOpenChat}>
            Message Grab
          </Button>
        </aside>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- StagePanel */

function StagePanel({ proposal: p, onOpenChat }: { proposal: Proposal; onOpenChat: () => void }) {
  switch (p.status) {
    case "offer_sent":
      return <OfferPanel proposal={p} onOpenChat={onOpenChat} />;
    case "agreement_sent":
      return <SignPanel proposal={p} />;
    case "signed":
      return (
        <>
          <Note icon="check-circle" tone="brand">
            Signed {p.agreement?.signedAt ? formatDay(p.agreement.signedAt) : ""} — you're
            partners. Grab will send the ride codes for your guests before the event.
          </Note>
          {p.agreement && <AgreementView proposal={p} agreement={p.agreement} />}
        </>
      );
    case "offer_accepted":
    case "pending_approval":
    case "approved":
      return (
        <>
          <Note icon="clock" tone="info">
            You accepted Grab's offer{" "}
            {reachedAt(p, "offer_accepted") ? `on ${formatDay(reachedAt(p, "offer_accepted")!)}` : ""}.
            Grab is finalising it — your agreement will appear here to sign.
          </Note>
          {p.offer && (
            <Card className="p-4">
              <SectionTitle>The offer you accepted</SectionTitle>
              <OfferSummary proposal={p} terms={p.offer} audience="organizer" />
            </Card>
          )}
        </>
      );
    case "organizer_countered":
      return (
        <Note icon="chat" tone="info">
          You proposed changes
          {p.counter ? ` on ${formatDay(p.counter.at)}` : ""}
          {p.counter?.changes.length ? `: ${p.counter.changes.join(", ").toLowerCase()}` : ""}. Grab
          is looking at them and will send a revised offer here.
        </Note>
      );
    case "declined":
      return (
        <Note icon="info" tone="muted">
          Not selected this time. Thank you for thinking of Grab — you can submit another event any
          time.
        </Note>
      );
    default:
      return (
        <Note icon="sparkle" tone="info">
          Grab is reviewing your proposal. You'll get an offer here — usually within a few days.
        </Note>
      );
  }
}

function Note({
  icon,
  tone,
  children,
}: {
  icon: IconName;
  tone: "brand" | "info" | "muted";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex gap-2.5 rounded-card border p-3.5",
        tone === "brand" && "border-brand-line bg-brand-soft",
        tone === "info" && "border-info-line bg-info-soft",
        tone === "muted" && "border-line bg-surface"
      )}
    >
      <Icon
        name={icon}
        size={16}
        className={cn(
          "mt-px shrink-0",
          tone === "brand" ? "text-brand-dark" : tone === "info" ? "text-info" : "text-ink-4"
        )}
      />
      <p className="text-[13px] leading-snug text-ink-2">{children}</p>
    </div>
  );
}

/* --------------------------------------------------------------- OfferPanel */

const CHANGE_OPTIONS = [
  "More codes",
  "Bigger discount",
  "Longer validity",
  "Fewer things in return",
  "Different booth spot",
  "Add cash sponsorship",
];

function OfferPanel({ proposal: p, onOpenChat }: { proposal: Proposal; onOpenChat: () => void }) {
  const { dispatch } = useProposals();
  const [proposing, setProposing] = useState(false);
  const [changes, setChanges] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const offer = p.offer;
  if (!offer) return null;

  const toggle = (c: string) =>
    setChanges((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-warn-soft text-warn">
          <Icon name="ticket" size={18} />
        </span>
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold text-ink">Grab's offer</h3>
          <p className="text-[11.5px] text-ink-3">
            {offer.round > 1 ? `Revised offer (round ${offer.round})` : "Received"} ·{" "}
            {formatDay(offer.sentAt)}
          </p>
        </div>
      </div>

      <OfferSummary proposal={p} terms={offer} audience="organizer" />

      <div className="mt-3">
        <Collapsible title="Grab's message" icon="chat">
          <p className="whitespace-pre-line text-[12.5px] leading-relaxed text-ink-2">{offer.message}</p>
        </Collapsible>
      </div>

      {proposing ? (
        <div className="mt-4 rounded-xl border border-line bg-canvas p-3.5">
          <p className="text-[13px] font-semibold text-ink">What would you like to change?</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CHANGE_OPTIONS.map((c) => {
              const on = changes.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(c)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[12.5px] transition-colors",
                    on
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-surface text-ink-2 hover:border-ink-4"
                  )}
                >
                  {c}
                </button>
              );
            })}
          </div>
          <label className="mt-3 block">
            <span className="text-[12px] font-semibold text-ink-2">Message to Grab</span>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. We expect 1,500 guests now — could we have 500 codes?"
              className={cn(inputClass, "mt-1.5 resize-none")}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              icon="send"
              disabled={changes.length === 0 && !message.trim()}
              onClick={() =>
                dispatch({ type: "counterOffer", id: p.id, changes, message: message.trim() })
              }
            >
              Send changes
            </Button>
            <Button variant="ghost" onClick={() => setProposing(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button icon="check" onClick={() => dispatch({ type: "acceptOffer", id: p.id })}>
            Accept offer
          </Button>
          <Button variant="secondary" icon="pen" onClick={() => setProposing(true)}>
            Propose changes
          </Button>
          <Button variant="ghost" icon="chat" onClick={onOpenChat}>
            Message Grab
          </Button>
        </div>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------------- SignPanel */

function SignPanel({ proposal: p }: { proposal: Proposal }) {
  const { dispatch } = useProposals();
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  if (!p.agreement) return null;
  const ready = name.trim().length >= 3 && agree;

  return (
    <>
      <Note icon="pen" tone="info">
        Your agreement is ready. Read it, then sign at the bottom.
      </Note>
      <AgreementView proposal={p} agreement={p.agreement} />
      <Card className="p-4 sm:p-5">
        <h3 className="text-[14px] font-bold text-ink">Sign the agreement</h3>
        <label className="mt-3 block">
          <span className="text-[12px] font-semibold text-ink-2">Your full name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            className={cn(inputClass, "mt-1.5 font-serif text-[16px] italic")}
          />
        </label>
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[12.5px] text-ink-2">
          <input
            type="checkbox"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-brand)]"
          />
          I have read this agreement and sign it on behalf of {organizerDisplay(p.contactEmail)}.
        </label>
        <Button
          className="mt-4"
          icon="pen"
          disabled={!ready}
          onClick={() => dispatch({ type: "signAgreement", id: p.id, name })}
        >
          Sign agreement
        </Button>
        <p className="mt-2 text-[11px] text-ink-4">
          Prototype: a typed name stands in for an e-signature.
        </p>
      </Card>
    </>
  );
}

/* ---------------------------------------------------------------- Submitted */

function Submitted({ proposal: p }: { proposal: Proposal }) {
  return (
    <section>
      <SectionTitle>What you submitted</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        <div className="grid grid-cols-2 divide-x divide-line">
          <Stat icon="users" value={p.audienceSize.toLocaleString()} label="Guests expected" />
          <Stat icon="car" value={p.service === "ride" || !p.service ? "Ride" : p.service} label="Grab service" />
        </div>
        <div className="space-y-2 p-3.5">
          <Fact icon="location">{p.location}</Fact>
          <Fact icon="calendar">Runs {CADENCES[p.cadence].label.toLowerCase()}</Fact>
          <Fact icon="file">{p.attachment.name}</Fact>
        </div>
        <ChipList title="You asked Grab for" text={p.keyAsk} tone="bg-brand-soft text-brand-dark border-brand-line" />
        <ChipList
          title="You offer in return"
          text={p.inReturn}
          extra={p.boothSpot ? `Booth at ${p.boothSpot.toLowerCase()}` : undefined}
          tone="bg-canvas text-ink-2 border-line"
        />
      </Card>
    </section>
  );
}

function Stat({ icon, value, label }: { icon: IconName; value: string; label: string }) {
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
    const booth = items.findIndex((i) => /booth/i.test(i));
    if (booth === -1) items.push(extra);
    else items[booth] = extra;
  }

  return (
    <div className="p-3.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-4">{title}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <span key={item} className={cn("rounded-full border px-2.5 py-1 text-[12px]", tone)}>
            {item}
          </span>
        ))}
      </div>
      {note && <p className="mt-2 text-[12.5px] leading-snug text-ink-2">{note}</p>}
    </div>
  );
}
