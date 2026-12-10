import { useEffect, useMemo, useRef, useState } from "react";
import { useProposals } from "../context/proposalStore";
import type { OfferTerms, Proposal } from "../types/proposal";
import { estimateScores } from "../lib/score";
import { meritValue } from "../lib/valuation";
import { recommendScheme, schemeCost } from "../lib/scheme";
import { draftCounterproposal } from "../lib/counterproposal";
import { missingInfoQuestions, listing } from "../lib/review";
import { inReview, reachedAt, staffStatus } from "../lib/status";
import { PARTNER_KINDS, askById, daysWaiting, proposalRef, type CounterAsk } from "../lib/partner";
import { discountById, usd } from "../lib/promo";
import { formatDates, formatDay } from "../lib/dates";
import Icon from "./Icon";
import { Badge, Button, Card, Collapsible } from "./ui";
import { AiSummaryCard, OrganizerCheckCard, ReadingCard, ValueEstimateCard } from "./AiReview";
import { DraftCard, OfferEditor } from "./OfferEditor";
import OfferSummary from "./OfferSummary";
import type { StaffSection } from "./StaffNav";
import { cn } from "../lib/cn";

/**
 * The review panel. The AI does the reading and the first draft — summary,
 * organizer check, value estimate, recommended offer, counterproposal — and
 * the reviewer edits and decides. Nothing here says "approve".
 */
export default function ProposalDetail({
  proposal,
  onOpenChat,
  onOpenSection,
  onDecided,
}: {
  proposal: Proposal;
  /** Opens this proposal's thread in the Messages section. */
  onOpenChat: () => void;
  /** Jumps to Approvals or Agreements for the later stages. */
  onOpenSection: (section: StaffSection) => void;
  /** Called after an offer is sent or the proposal declined. */
  onDecided?: (outcome: "sent" | "declined") => void;
}) {
  const { dispatch, messages, scoring, pastDeals } = useProposals();
  const body = useRef<HTMLDivElement>(null);
  const thread = messages.filter((m) => m.proposalId === proposal.id);
  const last = thread[thread.length - 1];

  // A proposal arrives unread; the pause stands in for the AI reading it.
  // Everything the organizer typed is shown at once — only the AI waits.
  const reading = !proposal.scores;
  const reviewing = inReview(proposal.status);

  useEffect(() => {
    // Opening a new proposal is what starts its review.
    dispatch({ type: "startReview", id: proposal.id });
  }, [proposal.id, dispatch]);

  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(
      () => dispatch({ type: "setScores", id: proposal.id, scores: estimateScores(proposal) }),
      1800
    );
    return () => clearTimeout(timer);
  }, [reading, proposal, dispatch]);

  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [proposal.id]);

  const estimate = useMemo(
    () => meritValue(proposal, pastDeals, scoring),
    [proposal, pastDeals, scoring]
  );
  const rec = useMemo(
    () => recommendScheme(proposal, estimate.mid, pastDeals),
    [proposal, estimate.mid, pastDeals]
  );

  // A countered or sent-back offer starts from what was last on the table.
  const startTerms = (): OfferTerms => {
    if (!proposal.offer) return rec.terms;
    const { value, scheme, asks, inKind } = proposal.offer;
    return { value, scheme, asks, inKind };
  };
  const [terms, setTerms] = useState<OfferTerms>(startTerms);

  // The draft follows the offer until the reviewer types in it.
  const [variant, setVariant] = useState(0);
  const [custom, setCustom] = useState<{ text: string; terms: string } | null>(null);
  const [drafting, setDrafting] = useState(false);
  const generated = draftCounterproposal(proposal, terms, variant);
  const draft = custom?.text ?? generated;
  const stale = custom !== null && custom.terms !== JSON.stringify(terms);

  function regenerate() {
    setDrafting(true);
    setCustom(null);
    setTimeout(() => {
      setVariant((v) => v + 1);
      setDrafting(false);
    }, 700);
  }

  // Every ask the AI suggested, plus any carried over from an earlier offer.
  const asks: CounterAsk[] = [
    ...rec.asks,
    ...terms.asks
      .filter((id) => !rec.asks.some((a) => a.id === id))
      .map((id) => askById(id))
      .filter((a) => a !== undefined),
  ];

  const status = staffStatus[proposal.status];
  const waiting = daysWaiting(proposal);
  const overdue = waiting >= 7 && reviewing;
  const cost = schemeCost(terms.scheme);

  function sendOffer() {
    dispatch({
      type: "sendOffer",
      id: proposal.id,
      terms: { ...terms, inKind: terms.inKind.map((i) => i.trim()).filter(Boolean) },
      message: draft.trim(),
    });
    onDecided?.("sent");
  }

  function askForInfo() {
    const questions = missingInfoQuestions(proposal);
    dispatch({
      type: "sendMessage",
      proposalId: proposal.id,
      from: "staff",
      text: `Thanks for your proposal for ${proposal.eventName}. Before we make an offer, could you share ${listing(questions)}?`,
    });
    onOpenChat();
  }

  function decline() {
    dispatch({ type: "setStatus", id: proposal.id, status: "declined" });
    onDecided?.("declined");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={body} className="scroll-quiet min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {/* Who, when, where — straight from the form, never behind a loader. */}
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={status.tone}>{status.label}</Badge>
            <span
              className={cn("text-[11px] font-semibold", overdue ? "text-warn" : "text-ink-4")}
            >
              waiting {waiting}d
            </span>
            <span className="tnum ml-auto text-[11px] text-ink-4">{proposalRef(proposal.id)}</span>
          </div>
          <h3 className="mt-2 text-xl font-bold leading-tight text-ink">{proposal.eventName}</h3>
          <div className="mt-2 grid gap-1 text-[13px] text-ink-2 sm:grid-cols-2">
            <Fact icon="calendar">{formatDates(proposal.date, proposal.endDate)}</Fact>
            <Fact icon="location">{proposal.location}</Fact>
            <Fact icon="users">
              {proposal.audienceSize.toLocaleString()} guests ·{" "}
              {PARTNER_KINDS[proposal.partnerKind].short.toLowerCase()}
            </Fact>
            <Fact icon="chat">{proposal.contactEmail}</Fact>
          </div>
        </div>

        {/* What came back since the last offer, before anything else. */}
        {proposal.status === "organizer_countered" && proposal.counter && (
          <div className="rounded-card border border-warn-line bg-warn-soft/60 p-3.5">
            <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-warn">
              <Icon name="chat" size={14} />
              Organizer proposed changes · {formatDay(proposal.counter.at)}
            </p>
            {proposal.counter.changes.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {proposal.counter.changes.map((c) => (
                  <span
                    key={c}
                    className="rounded-full border border-warn-line bg-surface px-2.5 py-1 text-[12px] text-ink-2"
                  >
                    {c}
                  </span>
                ))}
              </div>
            )}
            {proposal.counter.message && (
              <p className="mt-2 text-[12.5px] leading-snug text-ink-2">
                “{proposal.counter.message}”
              </p>
            )}
            <p className="mt-2 text-[11.5px] text-ink-3">
              The offer below starts from round {proposal.offer?.round ?? 1}. Adjust it and send a
              revised one.
            </p>
          </div>
        )}

        {proposal.sentBackNote && reviewing && (
          <div className="flex items-start gap-2 rounded-card border border-info-line bg-info-soft p-3.5 text-[12.5px]">
            <Icon name="shield" size={14} className="mt-0.5 shrink-0 text-info" />
            <p className="text-ink-2">
              <span className="font-semibold text-info">Sent back by approval (internal): </span>
              {proposal.sentBackNote}
            </p>
          </div>
        )}

        {/* a–c: the AI's reading of the proposal */}
        {reading ? (
          <ReadingCard />
        ) : (
          <>
            <AiSummaryCard proposal={proposal} />
            <OrganizerCheckCard proposal={proposal} />
            <ValueEstimateCard estimate={estimate} />
          </>
        )}

        {/* d–e: the offer — editable while in review, a record afterwards */}
        {!reading && reviewing && (
          <>
            <OfferEditor
              proposal={proposal}
              terms={terms}
              onChange={setTerms}
              onReset={() => {
                setTerms(rec.terms);
                setCustom(null);
              }}
              asks={asks}
              useRate={rec.useRate}
              estimate={estimate}
            />
            <DraftCard
              text={draft}
              onChange={(text) => setCustom({ text, terms: JSON.stringify(terms) })}
              onRegenerate={regenerate}
              drafting={drafting}
              stale={stale}
            />
          </>
        )}

        {!reviewing && proposal.offer && (
          <Card className="p-3.5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Icon name="send" size={15} className="shrink-0 text-ink-4" />
              <h4 className="text-[13px] font-semibold text-ink">
                Offer sent · round {proposal.offer.round}
              </h4>
              <span className="ml-auto text-[11px] text-ink-4">
                {formatDay(proposal.offer.sentAt)}
              </span>
            </div>
            <OfferSummary proposal={proposal} terms={proposal.offer} audience="staff" />
          </Card>
        )}

        {/* The trade at a glance — what goes out against what comes back. */}
        <div className="grid min-w-0 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-3.5 shadow-soft">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-4">
              <Icon name="wallet" size={13} />
              Grab puts in
            </p>
            <p className="tnum mt-1 text-xl font-bold text-ink">
              {(proposal.offer && !reviewing ? proposal.offer.scheme.codes : terms.scheme.codes).toLocaleString()}{" "}
              codes
            </p>
            <p className="mt-0.5 text-[11.5px] text-ink-3">
              ≈ {usd(proposal.offer && !reviewing ? schemeCost(proposal.offer.scheme) : cost)} expected
              cost ·{" "}
              {discountById(
                (proposal.offer && !reviewing ? proposal.offer.scheme : terms.scheme).discountId
              ).label}
            </p>
            <p className="mt-2 text-[12px] leading-snug text-ink-2">
              <span className="text-ink-4">They asked for: </span>
              {proposal.keyAsk}
            </p>
          </div>
          <div className="rounded-xl border border-brand-line bg-brand-soft p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-dark">
              <Icon name="handshake" size={13} />
              Grab gets back
            </p>
            <p className="tnum mt-1 text-xl font-bold text-ink">
              {proposal.audienceSize.toLocaleString()} guests
            </p>
            <p className="mt-0.5 text-[11.5px] text-ink-2">
              {proposal.audienceType || PARTNER_KINDS[proposal.partnerKind].label.toLowerCase()}
              {proposal.boothSpot && ` · booth at ${proposal.boothSpot.toLowerCase()}`}
            </p>
            <p className="mt-2 text-[12px] leading-snug text-ink-2">
              {proposal.inReturn || "Nothing offered yet"}
            </p>
          </div>
        </div>

        {/* The document — one quiet row, flagged only while unread. */}
        <Card
          className={cn(
            "flex flex-wrap items-center gap-3 p-3",
            !proposal.deckReadAt && "border-warn/40 bg-warn-soft/40"
          )}
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted-soft text-ink-3">
            <Icon name="file" size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-ink">{proposal.attachment.name}</p>
            <p className="mt-0.5 text-[11.5px]">
              {proposal.deckReadAt ? (
                <span className="text-brand-dark">Opened {readWhen(proposal.deckReadAt)}</span>
              ) : (
                <span className="font-semibold text-warn">Nobody has opened it</span>
              )}
            </p>
          </div>
          {proposal.attachment.url ? (
            <a
              href={proposal.attachment.url}
              target="_blank"
              rel="noreferrer"
              onClick={() => dispatch({ type: "markDeckRead", id: proposal.id })}
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-brand px-3 text-[13px] font-semibold text-white transition-colors hover:bg-brand-dark"
            >
              <Icon name="external" size={15} />
              Open deck
            </a>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              icon="check"
              disabled={!!proposal.deckReadAt}
              onClick={() => dispatch({ type: "markDeckRead", id: proposal.id })}
            >
              {proposal.deckReadAt ? "Marked read" : "Mark as read"}
            </Button>
          )}
        </Card>

        <Collapsible
          title="Conversation"
          hint={thread.length ? `${thread.length}` : "none yet"}
          icon="chat"
          defaultOpen={proposal.status === "organizer_countered"}
        >
          <button onClick={onOpenChat} className="flex w-full items-center gap-3 text-left">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-dark">
              <Icon name="chat" size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-ink">
                {thread.length ? "Open in Messages" : "Message the organizer"}
              </span>
              <span className="block truncate text-[11.5px] text-ink-3">
                {last
                  ? `${last.from === "staff" ? "You: " : ""}${last.text}`
                  : `Start a thread with ${proposal.contactEmail}`}
              </span>
            </span>
            <Icon name="arrow-right" size={17} className="shrink-0 text-ink-4" />
          </button>
        </Collapsible>
      </div>

      {/* f: the decision stays put, however far the body is scrolled. */}
      <div className="shrink-0 border-t border-line bg-surface p-3">
        {reviewing ? (
          <div className="flex flex-wrap gap-2">
            <Button
              className="min-w-[180px] flex-[2]"
              icon="send"
              disabled={reading || drafting || !draft.trim() || terms.scheme.codes < 1}
              onClick={sendOffer}
            >
              Send offer to organizer
            </Button>
            <Button
              className="flex-1"
              variant="secondary"
              icon="chat"
              disabled={reading}
              onClick={askForInfo}
            >
              Ask for more info
            </Button>
            <Button className="flex-1" variant="danger" icon="x" disabled={reading} onClick={decline}>
              Decline
            </Button>
          </div>
        ) : (
          <StageFooter proposal={proposal} onOpenChat={onOpenChat} onOpenSection={onOpenSection} />
        )}
      </div>
    </div>
  );
}

/** After the offer: where the proposal is and the one way forward. */
function StageFooter({
  proposal: p,
  onOpenChat,
  onOpenSection,
}: {
  proposal: Proposal;
  onOpenChat: () => void;
  onOpenSection: (section: StaffSection) => void;
}) {
  const view = (() => {
    switch (p.status) {
      case "offer_sent":
        return {
          text: `Offer sent ${p.offer ? formatDay(p.offer.sentAt) : ""} — waiting for the organizer to accept or propose changes.`,
          button: { label: "Message organizer", icon: "chat" as const, go: onOpenChat },
        };
      case "offer_accepted":
      case "pending_approval":
        return {
          text: "The organizer accepted. It now needs internal approval — the organizer sees “Grab is finalising”.",
          button: { label: "Open Approvals", icon: "shield" as const, go: () => onOpenSection("approvals") },
        };
      case "approved":
      case "agreement_sent":
        return {
          text:
            p.status === "approved"
              ? "Approved internally. The agreement draft is ready to review."
              : "Agreement sent — waiting for the organizer to sign.",
          button: { label: "Open agreement", icon: "file" as const, go: () => onOpenSection("agreements") },
        };
      case "signed":
        return {
          text: `Signed${p.agreement?.signedAt ? ` ${formatDay(p.agreement.signedAt)}` : ""}${
            p.agreement?.signedBy ? ` by ${p.agreement.signedBy}` : ""
          }.`,
          button: { label: "Open agreement", icon: "file" as const, go: () => onOpenSection("agreements") },
        };
      default: {
        const at = reachedAt(p, "declined");
        return {
          text: `Declined${at ? ` ${formatDay(at)}` : ""}.`,
          button: { label: "Message organizer", icon: "chat" as const, go: onOpenChat },
        };
      }
    }
  })();

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="min-w-0 flex-1 text-[12.5px] text-ink-2">{view.text}</p>
      <Button size="sm" variant="secondary" icon={view.button.icon} onClick={view.button.go}>
        {view.button.label}
      </Button>
    </div>
  );
}

function Fact({ icon, children }: { icon: "calendar" | "location" | "users" | "chat"; children: React.ReactNode }) {
  return (
    <p className="flex min-w-0 items-center gap-1.5">
      <Icon name={icon} size={14} className="shrink-0 text-ink-4" />
      <span className="truncate">{children}</span>
    </p>
  );
}

function readWhen(time: number): string {
  const mins = Math.round((Date.now() - time) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}
