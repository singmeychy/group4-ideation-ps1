import { useEffect, useMemo, useRef, useState } from "react";
import { useProposals } from "@/store/proposalStore";
import type { OfferTerms, PromoScheme, Proposal } from "@/types/proposal";
import { estimateScores } from "@/shared/domain/score";
import { meritValue } from "@/shared/domain/valuation";
import { recommendScheme, schemeCost } from "@/shared/domain/scheme";
import { draftCounterproposal } from "@/shared/domain/counterproposal";
import { draftOfferMessage, openDeck } from "@/features/proposals/proposalsApi";
import { isOffline } from "@/shared/api/api";
import { inReview, reachedAt } from "@/shared/domain/status";
import { PARTNER_KINDS, proposalRef } from "@/shared/domain/partner";
import { discountById, usd } from "@/shared/domain/promo";
import { formatDates, formatDay } from "@/shared/format/dates";
import Icon from "@/shared/ui/Icon";
import { Button, Card } from "@/shared/ui/ui";
import { ReadingCard } from "@/features/scoring/AiReview";
import { DraftCard } from "@/features/offers/OfferEditor";
import type { StaffSection } from "@/features/staff/StaffNav";
import { cn } from "@/shared/ui/cn";

/**
 * The review panel. The AI checks the organizer and drafts the
 * counterproposal; the value estimate and the offer itself are worked out in
 * the Offer builder, and whatever was set there is what gets sent.
 * Nothing here says "approve".
 */
export default function ProposalDetail({
  proposal,
  onOpenChat,
  onOpenSection,
  onDecided,
  draft: calcTerms,
  onOpenCalculator,
}: {
  proposal: Proposal;
  /** The offer as last set in the Offer builder, if it was opened. */
  draft?: OfferTerms;
  /** Opens the Offer builder on this proposal. */
  onOpenCalculator: () => void;
  /** Opens this proposal's thread in the Messages section. */
  onOpenChat: () => void;
  /** Jumps to Approvals or Agreements for the later stages. */
  onOpenSection: (section: StaffSection) => void;
  /** Called after an offer is sent or the proposal declined. */
  onDecided?: (outcome: "sent" | "declined") => void;
}) {
  const {
    scoring,
    pastDeals,
    startReview,
    setScores,
    markDeckRead,
    sendOffer: sendOfferAction,
    declineProposal,
  } = useProposals();
  const body = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [openingDeck, setOpeningDeck] = useState(false);
  const [actionFailure, setActionFailure] = useState<{ id: string; text: string } | null>(null);
  const actionError = actionFailure?.id === proposal.id ? actionFailure.text : "";

  // A proposal arrives unread; the pause stands in for the AI reading it.
  // Everything the organizer typed is shown at once — only the AI waits.
  const reading = !proposal.scores;
  const reviewing = inReview(proposal.status);

  useEffect(() => {
    // Opening a new proposal is what starts its review.
    void startReview(proposal.id).catch(() => undefined);
  }, [proposal.id, startReview]);

  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(
      () => void setScores(proposal.id, estimateScores(proposal)).catch(() => undefined),
      1800
    );
    return () => clearTimeout(timer);
  }, [reading, proposal, setScores]);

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
  const terms = calcTerms ?? startTerms();

  // The draft follows the offer until the reviewer types in it.
  const [custom, setCustom] = useState<{ text: string; terms: string } | null>(null);
  const [drafting, setDrafting] = useState(false);
  /** Why the AI draft failed, for this proposal only; the text already there stays. */
  const [draftFailure, setDraftFailure] = useState<{ id: string; text: string } | null>(null);
  const draftError = draftFailure?.id === proposal.id ? draftFailure.text : "";
  const generated = draftCounterproposal(proposal, terms, 0);
  const draft = custom?.text ?? generated;
  const stale = custom !== null && custom.terms !== JSON.stringify(terms);

  /** Asks the AI (through the backend) for a new draft. */
  async function regenerate() {
    setDrafting(true);
    setDraftFailure(null);
    try {
      const message = await draftOfferMessage(proposal.id, terms);
      setCustom({ text: message, terms: JSON.stringify(terms) });
    } catch (err) {
      setDraftFailure({
        id: proposal.id,
        text:
          isOffline(err) || !(err instanceof Error)
            ? "Could not reach the server. The draft below is unchanged."
            : err.message,
      });
    } finally {
      setDrafting(false);
    }
  }

  const cost = schemeCost(terms.scheme);

  async function sendOffer() {
    if (saving) return;
    setSaving(true);
    setActionFailure(null);
    try {
      await sendOfferAction(
        proposal.id,
        { ...terms, inKind: terms.inKind.map((i) => i.trim()).filter(Boolean) },
        draft.trim()
      );
      onDecided?.("sent");
    } catch (err) {
      setActionFailure({
        id: proposal.id,
        text:
          isOffline(err) || !(err instanceof Error)
            ? "Could not reach the server. The offer was not sent."
            : err.message,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleOpenDeck() {
    if (openingDeck) return;
    setOpeningDeck(true);
    setActionFailure(null);
    try {
      await openDeck(proposal.id);
      void markDeckRead(proposal.id).catch(() => undefined);
    } catch (err) {
      setActionFailure({
        id: proposal.id,
        text:
          isOffline(err) || !(err instanceof Error)
            ? "Could not reach the server to open the deck."
            : err.message,
      });
    } finally {
      setOpeningDeck(false);
    }
  }

  async function decline() {
    if (saving) return;
    setSaving(true);
    setActionFailure(null);
    try {
      await declineProposal(proposal.id);
      onDecided?.("declined");
    } catch (err) {
      setActionFailure({
        id: proposal.id,
        text:
          isOffline(err) || !(err instanceof Error)
            ? "Could not reach the server. The proposal was not declined."
            : err.message,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={body} className="scroll-quiet min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {/* Who, when, where — straight from the form, never behind a loader. */}
        <div>
          <div className="flex items-start gap-2">
            <h3 className="min-w-0 flex-1 text-2xl font-bold leading-tight text-ink">{proposal.eventName}</h3>
            <span className="tnum mt-1.5 shrink-0 text-[11px] text-ink-4">{proposalRef(proposal.id)}</span>
          </div>
          <div className="mt-2.5 grid gap-1.5 text-[15px] text-ink-2">
            <Fact icon="calendar">{formatDates(proposal.date, proposal.endDate)}</Fact>
            <Fact icon="location">{proposal.location}</Fact>
            <Fact icon="users">
              {proposal.audienceSize.toLocaleString()} guests ·{" "}
              {PARTNER_KINDS[proposal.partnerKind].label.toLowerCase()}
            </Fact>
            <Fact icon="chat">{proposal.contactEmail}</Fact>
          </div>
        </div>

        {proposal.sentBackNote && reviewing && (
          <div className="flex items-start gap-2 rounded-card border border-info-line bg-info-soft p-3.5 text-[13px]">
            <Icon name="shield" size={14} className="mt-0.5 shrink-0 text-info" />
            <p className="text-ink-2">
              <span className="font-medium text-info">Sent back by approval (internal): </span>
              {proposal.sentBackNote}
            </p>
          </div>
        )}

        {/* The organizer's own write-up, when they left one. */}
        {proposal.summary && (
          <div className="rounded-xl border border-line bg-surface p-3.5 shadow-soft">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-4">
              <Icon name="chat" size={13} />
              In the organizer's words
            </p>
            <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed text-ink-2">
              {proposal.summary}
            </p>
          </div>
        )}

        {/* The trade at a glance — what goes out against what comes back. */}
        <div className="grid min-w-0 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-3.5 shadow-soft">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-4">
              <Icon name="wallet" size={13} />
              Key ask
            </p>
            <p className="tnum mt-1 text-xl font-medium text-ink">
              {(proposal.offer && !reviewing ? proposal.offer.scheme.codes : terms.scheme.codes).toLocaleString()}{" "}
              codes
            </p>
            <Bullets
              items={[
                `≈ ${usd(proposal.offer && !reviewing ? schemeCost(proposal.offer.scheme) : cost)} expected cost`,
                discountById((proposal.offer && !reviewing ? proposal.offer.scheme : terms.scheme).discountId)
                  .label,
                ...splitList(proposal.keyAsk),
              ]}
            />
          </div>
          <div className="rounded-xl border border-brand-line bg-brand-soft p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-brand-dark">
              <Icon name="handshake" size={13} />
              Grab gets back
            </p>
            <p className="tnum mt-1 text-xl font-medium text-ink">
              {proposal.audienceSize.toLocaleString()} guests
            </p>
            <Bullets
              items={[
                ...splitList(proposal.audienceType || PARTNER_KINDS[proposal.partnerKind].label),
                ...(proposal.boothSpot ? [`Booth at ${proposal.boothSpot.toLowerCase()}`] : []),
                ...(splitList(proposal.inReturn).length ? splitList(proposal.inReturn) : ["Nothing offered yet"]),
              ]}
            />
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
            <p className="truncate text-[13px] font-medium text-ink">{proposal.attachment.name}</p>
            <p className="mt-0.5 text-[12px]">
              {proposal.deckReadAt ? (
                <span className="text-brand-dark">Opened {readWhen(proposal.deckReadAt)}</span>
              ) : (
                <span className="font-medium text-warn">Nobody has opened it</span>
              )}
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            icon="external"
            disabled={openingDeck}
            onClick={() => void handleOpenDeck()}
          >
            {openingDeck ? "Opening…" : "Open deck"}
          </Button>
        </Card>

        {/* Is it fair, and can we trust them — the AI's work, after the facts. */}
        {reading ? (
          <ReadingCard />
        ) : (
          <>
            <OfferCard
              scheme={proposal.offer && !reviewing ? proposal.offer.scheme : terms.scheme}
              status={
                reviewing
                  ? { label: calcTerms ? "Draft · edited" : "Draft", tone: "muted" }
                  : proposal.offer
                    ? { label: `Sent ${formatShort(proposal.offer.sentAt)}`, tone: "brand" }
                    : { label: "Not sent", tone: "muted" }
              }
              basedOn={rec.useRate.basedOn.length}
              action={proposal.offer && !reviewing ? "View offer" : "Build offer"}
              onOpen={onOpenCalculator}
            />
          </>
        )}

        {/* The reply, while in review. */}
        {!reading && reviewing && (
          <>
            <DraftCard
              text={draft}
              onChange={(text) => setCustom({ text, terms: JSON.stringify(terms) })}
              onRegenerate={() => void regenerate()}
              drafting={drafting}
              stale={stale}
              error={draftError}
            />
          </>
        )}
      </div>

      {/* f: the decision stays put, however far the body is scrolled. */}
      <div className="shrink-0 border-t border-line bg-surface p-3">
        {actionError && (
          <p role="alert" className="mb-2 flex items-center gap-1.5 rounded-lg bg-warn-soft px-2.5 py-1.5 text-[12px] text-warn">
            <Icon name="info" size={12} className="shrink-0" />
            {actionError}
          </p>
        )}
        {reviewing ? (
          <div className="flex flex-wrap gap-2">
            <Button
              className="min-w-[180px] flex-[2]"
              icon="send"
              disabled={reading || drafting || saving || !draft.trim() || terms.scheme.codes < 1}
              onClick={() => void sendOffer()}
            >
              {saving ? "Sending…" : "Send"}
            </Button>
            <Button
              className="flex-1"
              variant="secondary"
              icon="chat"
              onClick={onOpenChat}
            >
              Chat
            </Button>
            <Button
              className="flex-1"
              variant="danger"
              icon="x"
              disabled={reading || saving}
              onClick={() => void decline()}
            >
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
      <p className="min-w-0 flex-1 text-[13px] text-ink-2">{view.text}</p>
      <Button size="sm" variant="secondary" icon={view.button.icon} onClick={view.button.go}>
        {view.button.label}
      </Button>
    </div>
  );
}

function Fact({ icon, children }: { icon: "calendar" | "location" | "users" | "chat"; children: React.ReactNode }) {
  return (
    <p className="flex min-w-0 items-center gap-2">
      <Icon name={icon} size={16} className="shrink-0 text-ink-4" />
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

/** The offer in one card: the scheme, what it should cost, and the way in to change it. */
function OfferCard({
  scheme,
  status,
  basedOn,
  action,
  onOpen,
}: {
  scheme: PromoScheme;
  status: { label: string; tone: "brand" | "muted" };
  basedOn: number;
  /** "Build offer" before it is sent, "View offer" after. */
  action: string;
  onOpen: () => void;
}) {
  const tiles = [
    { label: "Expected use", value: `~${Math.round(scheme.useRate * 100)}%` },
    { label: "Expected cost", value: `≈ ${usd(schemeCost(scheme))}` },
    { label: "Based on", value: basedOn ? `${basedOn} event${basedOn === 1 ? "" : "s"}` : "—" },
  ];
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-ink-3">Offer</p>
          <p className="tnum mt-0.5 text-[17px] font-semibold text-ink">
            {scheme.codes.toLocaleString()} codes · {discountById(scheme.discountId).label}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-md px-2 py-1 text-[12px] font-medium",
            status.tone === "brand" ? "bg-brand-soft text-brand-dark" : "bg-muted-soft text-ink-3"
          )}
        >
          {status.label}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="min-w-0 rounded-xl bg-canvas p-3">
            <p className="truncate text-[12px] text-ink-3">{t.label}</p>
            <p className="tnum mt-0.5 truncate text-lg font-semibold text-ink">{t.value}</p>
          </div>
        ))}
      </div>

      <Button variant="secondary" icon="calculator" block className="mt-3" onClick={onOpen}>
        {action}
      </Button>
    </Card>
  );
}

/** "22 Nov" — the year only when it is not this one. */
function formatShort(time: number): string {
  const d = new Date(time);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

/** "a, b, c" as separate items, blanks dropped. */
const splitList = (text?: string) =>
  (text ?? "")
    .split(/,|\n|—/)
    .map((s) => s.replace(/^[\s•\-*]+/, "").trim())
    .filter(Boolean);

/** The trade cards' details, one point per line. */
function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-1.5 space-y-0.5 text-[12px] leading-snug text-ink-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-1.5">
          <span aria-hidden className="text-ink-4">•</span>
          <span className="min-w-0">{item.charAt(0).toUpperCase() + item.slice(1)}</span>
        </li>
      ))}
    </ul>
  );
}
