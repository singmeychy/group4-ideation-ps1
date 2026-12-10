import { useEffect, useRef } from "react";
import { useProposals } from "../context/proposalStore";
import type { Proposal } from "../types/proposal";
import {
  SCORE_LABELS,
  estimateScores,
  fitLabel,
  recommendation,
  scoreInsights,
  totalScore,
  verdict,
} from "../lib/score";
import type { Verdict } from "../lib/score";
import { WEIGHT_KEYS } from "../lib/scoring";
import { staffStatus } from "../lib/status";
import {
  PARTNER_KINDS,
  TRACKS,
  codeValue,
  daysWaiting,
  proposalRef,
  reviewTrack,
} from "../lib/partner";
import Icon from "./Icon";
import { Badge, Button, Card, Collapsible, Meter, ScoreRing } from "./ui";
import type { RingTone } from "./ui";
import { cn } from "../lib/cn";
import { formatDates } from "../lib/dates";

/**
 * How each verdict is dressed. A recommendation to decline is never shown in
 * the brand green that elsewhere means "go" — the colour has to agree with
 * the word next to it, because the colour is what gets read first.
 */
const VERDICT_STYLE: Record<Verdict, { strip: string; text: string; ring: RingTone }> = {
  approve: {
    strip: "border-brand-line bg-brand-soft",
    text: "text-brand-dark",
    ring: "brand",
  },
  negotiate: {
    strip: "border-info-line bg-info-soft",
    text: "text-info",
    ring: "info",
  },
  decline: {
    strip: "border-danger-line bg-danger-soft",
    text: "text-danger",
    ring: "danger",
  },
};

/**
 * The review panel. It fills the drawer: a scrolling body with the three
 * things a decision needs, and the decision itself pinned to the bottom
 * where it is always in reach.
 */
export default function ProposalDetail({
  proposal,
  onOpenChat,
  onOpenPromos,
  onDecided,
}: {
  proposal: Proposal;
  /** Opens this proposal's thread in the Messages section. */
  onOpenChat: () => void;
  /** Jumps to the Promos section, where the codes are set up. */
  onOpenPromos: () => void;
  /** Called after approve or decline, so the queue can move on by itself. */
  onDecided?: (status: "approved" | "rejected") => void;
}) {
  const { dispatch, messages, scoring } = useProposals();
  const body = useRef<HTMLDivElement>(null);
  const thread = messages.filter((m) => m.proposalId === proposal.id);
  const last = thread[thread.length - 1];

  // A proposal arrives unscored; the pause stands in for Grab reading it.
  // Only the score waits — everything the organizer typed is shown at once.
  const isScoring = !proposal.scores;

  useEffect(() => {
    if (!isScoring) return;
    const timer = setTimeout(
      () =>
        dispatch({
          type: "setScores",
          id: proposal.id,
          scores: estimateScores(proposal),
        }),
      1800
    );
    return () => clearTimeout(timer);
  }, [isScoring, proposal, dispatch]);

  // The drawer stays open as the reviewer steps through the queue, so each
  // new proposal has to start at its own header rather than mid-scroll.
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [proposal.id]);

  const status = staffStatus[proposal.status];
  const track = TRACKS[reviewTrack(proposal, scoring)];
  const waiting = daysWaiting(proposal);
  const overdue = waiting >= 7 && proposal.status === "new";
  const total = proposal.scores ? totalScore(proposal.scores, scoring) : null;
  const insights = proposal.scores ? scoreInsights(proposal.scores) : [];
  // While scoring, nothing has been judged yet — stay neutral rather than
  // implying a verdict the tool has not reached.
  const style = total === null ? null : VERDICT_STYLE[verdict(total, scoring)];

  /** Records the decision, then hands the reviewer the next one waiting. */
  function decide(status: "approved" | "rejected") {
    dispatch({ type: "setStatus", id: proposal.id, status });
    onDecided?.(status);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={body} className="scroll-quiet min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {/* Tier one: who, when, where, and how good a fit — no scrolling. */}
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={track.tone} icon="clock">
                {track.label} · {track.sla}
              </Badge>
              {proposal.status !== "new" && (
                <Badge tone={status.tone}>{status.label}</Badge>
              )}
              <span
                className={cn(
                  "text-[11px] font-semibold",
                  overdue ? "text-warn" : "text-ink-4"
                )}
              >
                waiting {waiting}d
              </span>
            </div>

            <h3 className="mt-2 text-xl font-bold leading-tight text-ink">
              {proposal.eventName}
            </h3>

            {/* Never hidden behind a loading state — the organizer typed it. */}
            <div className="mt-2 space-y-1 text-[13px] text-ink-2">
              <p className="flex items-center gap-1.5">
                <Icon name="calendar" size={14} className="shrink-0 text-ink-4" />
                <span className="tnum font-medium">
                  {formatDates(proposal.date, proposal.endDate)}
                </span>
              </p>
              <p className="flex items-center gap-1.5">
                <Icon name="location" size={14} className="shrink-0 text-ink-4" />
                <span className="truncate font-medium">{proposal.location}</span>
              </p>
              <p className="flex items-center gap-1.5">
                <Icon name="users" size={14} className="shrink-0 text-ink-4" />
                <span className="truncate">
                  {proposal.audienceSize.toLocaleString()} guests ·{" "}
                  {PARTNER_KINDS[proposal.partnerKind].label.toLowerCase()}
                </span>
              </p>
              <p className="flex items-center gap-1.5">
                <Icon name="chat" size={14} className="shrink-0 text-ink-4" />
                <span className="truncate">{proposal.contactEmail}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-center gap-1">
            {total === null ? (
              <>
                <div className="h-[84px] w-[84px] animate-pulse rounded-full bg-muted-soft" />
                <p className="text-[11px] font-medium text-ink-4">Scoring…</p>
              </>
            ) : (
              <>
                <ScoreRing value={total} label="fit" size={84} tone={style!.ring} />
                <p className={cn("text-[12px] font-bold", style!.text)}>
                  {fitLabel(total, scoring)}
                </p>
              </>
            )}
          </div>
        </div>

        {/* What the tool suggests, stated once. */}
        <div
          className={cn(
            "flex items-start gap-1.5 rounded-xl border px-3 py-2.5 text-[12.5px]",
            style ? style.strip : "border-line bg-muted-soft"
          )}
        >
          <Icon
            name="sparkle"
            size={14}
            className={cn("mt-0.5 shrink-0", style ? style.text : "text-ink-4")}
          />
          <div className="min-w-0">
            <p className={cn("font-semibold", style ? style.text : "text-ink-3")}>
              {total === null ? "Reading the proposal…" : recommendation(total, scoring)}
            </p>
            {/* The lane's own guidance — a separate statement from the
                score's, so it does not read as one contradictory line. */}
            <p className="mt-0.5 text-[11.5px] text-ink-3">{track.note}</p>
          </div>
        </div>

        {/* Tier two: the trade. If Grab puts this in, this comes back. */}
        <div className="grid min-w-0 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-3.5 shadow-soft">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-4">
              <Icon name="wallet" size={13} />
              Grab puts in
            </p>
            <p className="tnum mt-1 text-xl font-bold text-ink">
              {proposal.codesNeeded.toLocaleString()} codes
            </p>
            <p className="mt-0.5 text-[11.5px] text-ink-3">
              ≈ ${codeValue(proposal.codesNeeded).toLocaleString()} in ride value ·
              negotiable
            </p>
            <p className="mt-2 text-[12px] leading-snug text-ink-2">{proposal.keyAsk}</p>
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
              {proposal.audienceType ||
                PARTNER_KINDS[proposal.partnerKind].label.toLowerCase()}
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
            <Icon name="clipboard" size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-ink">
              {proposal.attachment.name}
            </p>
            <p className="mt-0.5 text-[11.5px]">
              {proposal.deckReadAt ? (
                <span className="text-brand-dark">
                  Opened {readWhen(proposal.deckReadAt)}
                </span>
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
              <Icon name="arrow-right" size={15} />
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

        {/* Tier three: folded away until the reviewer wants to argue with
            the headline, negotiate, or read the thread. */}
        {total !== null && (
          <Collapsible
            title="Why this score"
            hint={`${total} of 100`}
            icon="chart"
          >
            <ul className="space-y-1.5">
              {insights.map((it) => (
                <li
                  key={it.text}
                  className="flex items-start gap-1.5 text-[12.5px] text-ink-2"
                >
                  <Icon
                    name={it.kind === "strength" ? "check" : "x"}
                    size={13}
                    className={cn(
                      "mt-0.5 shrink-0",
                      it.kind === "strength" ? "text-brand" : "text-danger"
                    )}
                  />
                  {it.text}
                </li>
              ))}
            </ul>
            <div className="mt-3 space-y-2.5 border-t border-line pt-3">
              {WEIGHT_KEYS.map((key) => (
                <div key={key}>
                  <div className="mb-1 flex items-baseline justify-between text-[12px]">
                    <span className="text-ink-2">
                      {SCORE_LABELS[key]}
                      <span className="ml-1.5 text-[11px] text-ink-4">
                        {Math.round(scoring.weights[key] * 100)}% weight
                      </span>
                    </span>
                    <span className="tnum font-semibold text-ink">
                      {proposal.scores![key]}
                    </span>
                  </div>
                  <Meter value={proposal.scores![key]} />
                </div>
              ))}
            </div>
          </Collapsible>
        )}

        {/* Approving is only half the job: nothing reaches a guest until
            the team issues the codes. */}
        {proposal.status === "approved" && !proposal.promo && (
          <button
            onClick={onOpenPromos}
            className="flex w-full items-center gap-3 rounded-card border border-warn/40 bg-warn-soft/40 p-3.5 text-left transition-colors hover:border-warn/70"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-warn-soft text-warn">
              <Icon name="ticket" size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-ink">
                Promo codes not issued yet
              </span>
              <span className="block text-[11.5px] text-ink-3">
                Set the code, discount and volume in Promos
              </span>
            </span>
            <Icon name="arrow-right" size={17} className="shrink-0 text-ink-4" />
          </button>
        )}

        {proposal.promo && (
          <Collapsible
            title="Promo performance"
            hint={`${proposal.promo.redeemed} of ${proposal.promo.quantity} used`}
            icon="ticket"
          >
            <div className="flex items-baseline gap-2">
              <p className="tnum text-2xl font-bold text-brand-dark">
                {proposal.promo.redeemed}
              </p>
              <p className="text-[12.5px] text-ink-3">
                of {proposal.promo.quantity} codes redeemed · code{" "}
                <span className="font-semibold text-ink">{proposal.promo.code}</span>
              </p>
            </div>
            <Meter
              className="mt-2.5"
              value={(proposal.promo.redeemed / proposal.promo.quantity) * 100}
            />
          </Collapsible>
        )}

        <Collapsible
          title="Conversation"
          hint={thread.length ? `${thread.length}` : "none yet"}
          icon="chat"
        >
          <button
            onClick={onOpenChat}
            className="flex w-full items-center gap-3 text-left"
          >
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

        <p className="tnum pt-1 text-center text-[11px] text-ink-4">
          {proposalRef(proposal.id)}
        </p>
      </div>

      {/* The decision stays put, however far the body is scrolled. */}
      <div className="flex shrink-0 gap-2 border-t border-line bg-surface p-3">
        <Button
          className="flex-1"
          disabled={isScoring}
          icon="check"
          onClick={() => decide("approved")}
        >
          Approve
        </Button>
        <Button
          className="flex-1"
          variant="secondary"
          disabled={isScoring}
          icon="chat"
          onClick={() => {
            dispatch({ type: "setStatus", id: proposal.id, status: "negotiating" });
            onOpenChat();
          }}
        >
          Negotiate
        </Button>
        <Button
          className="flex-1 bg-amber-900"
          variant="danger"
          disabled={isScoring}
          icon="x"
          onClick={() => decide("rejected")}
        >
          Decline
        </Button>
      </div>
    </div>
  );
}

function readWhen(time: number): string {
  const mins = Math.round((Date.now() - time) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  return `${Math.round(mins / 60)}h ago`;
}
