import { useCallback, useEffect, useRef, useState } from "react";
import { useProposals } from "@/store/proposalStore";
import type { OfferTerms, PromoScheme, Proposal } from "@/types/proposal";
import type { CashForecastOk } from "@/features/scoring/forecast";
import { usd } from "@/shared/domain/promo";
import { estimateScores } from "@/shared/domain/score";
import { useOfferBasis } from "@/features/scoring/offerBasis";
import { useAiDraft } from "@/features/offers/aiDraft";
import { isOffline } from "@/shared/api/api";
import { askedCash, cashOf, costLabel, hasOffer, cashOnly, offerLabel, pickedAsks, termsOf } from "@/shared/domain/scheme";
import { inReview, reachedAt } from "@/shared/domain/status";
import { PARTNER_KINDS, guestLabel, proposalRef } from "@/shared/domain/partner";
import { formatDates, formatDay } from "@/shared/format/dates";
import Icon from "@/shared/ui/Icon";
import { Button, Card } from "@/shared/ui/ui";
import DeckPopup from "@/features/proposals/DeckPopup";
import { ForecastChanged, ReadingCard } from "@/features/scoring/AiReview";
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
  onDraft,
}: {
  proposal: Proposal;
  /** The offer as last set in the Offer builder, if it was opened. */
  draft?: OfferTerms;
  /** Keeps an offer as set, or with undefined drops it. */
  onDraft: (terms: OfferTerms | undefined) => void;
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
    startReview,
    setScores,
    markDeckRead,
    sendOffer: sendOfferAction,
    declineProposal,
  } = useProposals();
  const basis = useOfferBasis(proposal, { terms: calcTerms });
  const [deckOpen, setDeckOpen] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [actionFailure, setActionFailure] = useState<{ id: string; text: string } | null>(null);
  const actionError = actionFailure?.id === proposal.id ? actionFailure.text : "";

  // A proposal arrives unread; the pause stands in for the AI reading it.
  // Everything the organizer typed is shown at once — only the AI waits.
  const unscored = !proposal.scores;
  const reading = unscored || basis.loading;
  const reviewing = inReview(proposal.status);

  useEffect(() => {
    // Opening a new proposal is what starts its review.
    void startReview(proposal.id).catch(() => undefined);
  }, [proposal.id, startReview]);

  useEffect(() => {
    if (!unscored) return;
    const timer = setTimeout(
      () => void setScores(proposal.id, estimateScores(proposal)).catch(() => undefined),
      1800
    );
    return () => clearTimeout(timer);
  }, [unscored, proposal, setScores]);

  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [proposal.id]);

  // A countered or sent-back offer starts from what was last on the table.
  const set = calcTerms ?? (proposal.offer && termsOf(proposal.offer));
  const terms = set ?? basis.terms;

  // The draft follows the offer until the reviewer types in it.
  const ai = useAiDraft(proposal, terms, reviewing && !reading && hasOffer(terms));
  const draft = ai.text;

  const headline = askHeadline(proposal.keyAsk);

  // The offer to show: what was sent, or what is still being worked out.
  const shown = proposal.offer && !reviewing ? proposal.offer.scheme : terms.scheme;

  // Closing the document is what counts as having read it.
  const closeDeck = useCallback(() => {
    setDeckOpen(false);
    void markDeckRead(proposal.id).catch(() => undefined);
  }, [markDeckRead, proposal.id]);

  async function sendOffer() {
    if (saving) return;
    setSaving(true);
    setActionFailure(null);
    try {
      await sendOfferAction(
        proposal.id,
        { ...terms, inKind: terms.inKind.map((i) => i.trim()).filter(Boolean) },
        draft.trim(),
        basis.guests
      );
      onDraft(undefined);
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
              {guestLabel(proposal.audienceSize)} guests ·{" "}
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

        {/* The trade at a glance — what goes out against what comes back. */}
        <div className="grid min-w-0 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-3.5 shadow-soft">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-4">
              <Icon name="wallet" size={13} />
              Key ask
            </p>
            {/* Only what the organizer asked for. Grab's own numbers are in the offer. */}
            <p className="tnum mt-1 text-xl font-medium text-ink">{headline}</p>
            <Bullets
              items={splitList(proposal.keyAsk).filter(
                (item) => item !== headline && !IN_HEADLINE.test(item)
              )}
            />
          </div>
          <div className="rounded-xl border border-brand-line bg-brand-soft p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-brand-dark">
              <Icon name="handshake" size={13} />
              Grab gets back
            </p>
            <p className="tnum mt-1 text-xl font-medium text-ink">
              {guestLabel(proposal.audienceSize)} guests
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
        <button
          type="button"
          onClick={() => setDeckOpen(true)}
          aria-label={`Open ${proposal.attachment.name}`}
          className={cn(
            "flex w-full items-center gap-3 rounded-card border p-3 text-left shadow-soft transition-colors",
            proposal.deckReadAt
              ? "border-line bg-surface hover:border-brand-line"
              : "border-warn/40 bg-warn-soft/40 hover:border-warn"
          )}
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted-soft text-ink-3">
            <Icon name="file" size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium text-ink">{proposal.attachment.name}</span>
            <span className="mt-0.5 block text-[12px]">
              {proposal.deckReadAt ? (
                <span className="text-brand-dark">Opened {readWhen(proposal.deckReadAt)}</span>
              ) : (
                <span className="font-medium text-warn">Nobody has opened it</span>
              )}
            </span>
          </span>
          <Icon name="external" size={16} className="shrink-0 text-ink-4" />
        </button>
        {deckOpen && (
          <DeckPopup
            file={proposal.attachment}
            fallback={submittedText(proposal)}
            onClose={closeDeck}
          />
        )}

        {/* Is it fair, and can we trust them — the AI's work, after the facts. */}
        {reading ? (
          <ReadingCard />
        ) : (
          <>
            {basis.update && (
              <ForecastChanged
                update={basis.update}
                guests={basis.guests}
                onTake={(take) => {
                  const next = take(set);
                  if (next) onDraft(next);
                }}
              />
            )}
            <OfferCard
              scheme={shown}
              untouched={reviewing && !calcTerms}
              status={
                reviewing
                  ? { label: calcTerms ? "Draft · edited" : "Draft", tone: "muted" }
                  : proposal.offer
                    ? { label: `Sent ${formatShort(proposal.offer.sentAt)}`, tone: "brand" }
                    : { label: "Not sent", tone: "muted" }
              }
              basedOn={basis.basedOn(shown.discountId)}
              note={
                !reviewing
                  ? null
                  : cashOnly(shown)
                    ? basis.cashReason
                    : (basis.reason(shown.discountId) ??
                      (pickedAsks(proposal.keyAsk).cash ? basis.cashReason : null))
              }
              cashForecast={basis.cash}
              cashAsked={askedCash(proposal)}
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
              onChange={ai.edit}
              onRegenerate={ai.regenerate}
              drafting={ai.drafting}
              error={ai.error}
              stale={ai.stale}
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
              disabled={reading || saving || ai.drafting || ai.stale || draft.trim().length < 10 || !hasOffer(terms)}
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
            <Button className="flex-1" variant="danger" icon="x" disabled={reading || saving} onClick={() => void decline()}>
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

/** The answers as submitted, for a proposal with no document to open. */
const submittedText = (p: Proposal) =>
  [
    p.eventName,
    `${formatDates(p.date, p.endDate)}\n${p.location}\n${guestLabel(p.audienceSize)} guests${p.audienceType ? ` · ${p.audienceType}` : ""}`,
    p.summary,
    `Key ask: ${p.keyAsk}`,
    `Grab gets back: ${p.inReturn}`,
  ]
    .filter(Boolean)
    .join("\n\n");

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
  untouched,
  status,
  basedOn,
  note,
  cashForecast,
  cashAsked,
  action,
  onOpen,
}: {
  scheme: PromoScheme;
  /** Still the suggestion: staff have not set or sent an offer. */
  untouched: boolean;
  status: { label: string; tone: "brand" | "muted" };
  basedOn: number;
  /** Why there is no forecast behind it. */
  note: string | null;
  /** What similar events got in cash. */
  cashForecast: CashForecastOk | null;
  /** The amount in the proposal, when it gives one. */
  cashAsked: number | undefined;
  /** "Build offer" before it is sent, "View offer" after. */
  action: string;
  onOpen: () => void;
}) {
  const events = (n: number) => (n ? `${n} event${n === 1 ? "" : "s"}` : "—");
  const tiles = cashOnly(scheme)
    ? [
        { label: "Cash forecast", value: cashForecast ? usd(cashForecast.amount) : "—" },
        { label: "They asked for", value: cashAsked ? usd(cashAsked) : "—" },
        { label: "Based on", value: events(cashForecast?.closest_events.length ?? 0) },
      ]
    : [
        { label: "Expected use", value: scheme.useRate > 0 ? `~${Math.round(scheme.useRate * 100)}%` : "—" },
        { label: "Expected cost", value: costLabel(scheme) },
        { label: "Based on", value: events(basedOn) },
      ];
  return (
    <Card className="p-4">
      <div className={cn("flex gap-3", untouched && cashOnly(scheme) ? "items-center" : "items-start")}>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-ink-3">Offer</p>
          {/* Suggested cash is left to the tiles. An amount staff set or sent is always shown. */}
          {!(untouched && cashOnly(scheme)) && (
            <p className="tnum mt-0.5 text-[17px] font-semibold text-ink">{offerLabel(scheme)}</p>
          )}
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

      {!cashOnly(scheme) && cashOf(scheme) > 0 && cashForecast && (
        <p className="tnum mt-3 text-[13px] text-ink-3">
          Cash forecast {usd(cashForecast.amount)}
          {cashAsked ? `, they asked for ${usd(cashAsked)}` : ""}
        </p>
      )}
      {note && <p className="mt-3 text-[13px] text-ink-3">{note}</p>}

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

/** "a, b, c" as separate items. Commas in "1,500" or inside brackets stay. */
const splitList = (text?: string) =>
  (text ?? "")
    .split(/,(?!\d{3})(?![^(]*\))|\n|—/)
    .map((s) => s.replace(/^[\s•\-*]+/, "").trim())
    .filter(Boolean);

const PICKUP = "Pickup & drop-off point";

/** Asks the headline already says, so the list below does not repeat them. */
const IN_HEADLINE = /^(promo codes for guests(: [\d,]+)?|cash sponsorship(: \$[\d,]+)?|something else)$/i;

/**
 * "5,000 promo codes", "$1,000 cash", or both. The number is only ever
 * the organizer's own; without one it names the ask and gives no figure.
 * With neither it is the pickup point, or an other request told in the list.
 */
function askHeadline(keyAsk: string): string {
  const { codes, cash } = pickedAsks(keyAsk);
  const parts = [
    codes && (codes.amount ? `${codes.amount} promo codes` : "Promo codes"),
    cash && (cash.amount ? `${cash.amount} cash` : "Cash sponsorship"),
  ].filter(Boolean);
  if (parts.length) return parts.join(" + ");
  return keyAsk.startsWith(PICKUP) ? PICKUP : "Other request";
}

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
