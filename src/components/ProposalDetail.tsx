import { useEffect, useRef, useState } from "react";
import { useProposals } from "../context/proposalStore";
import type { Proposal, Scores } from "../types/proposal";
import {
  SCORE_LABELS,
  WEIGHTS,
  estimateScores,
  fitLabel,
  recommendation,
  scoreInsights,
  totalScore,
} from "../lib/score";
import { staffStatus } from "../lib/status";
import {
  PARTNER_KINDS,
  TRACKS,
  codeValue,
  counterAsks,
  daysWaiting,
  proposalRef,
  reviewTrack,
} from "../lib/partner";
import Icon from "./Icon";
import { Badge, Button, Card, Meter, ScoreRing, SectionTitle } from "./ui";
import { cn } from "../lib/cn";
import { formatDates } from "../lib/dates";

export default function ProposalDetail({
  proposal,
  onOpenChat,
  onDecided,
}: {
  proposal: Proposal;
  /** Opens this proposal's thread in the Messages section. */
  onOpenChat: () => void;
  /** Called after approve or decline, so the queue can move on by itself. */
  onDecided?: (status: "approved" | "rejected") => void;
}) {
  const { dispatch, messages } = useProposals();
  const root = useRef<HTMLDivElement>(null);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const thread = messages.filter((m) => m.proposalId === proposal.id);
  const last = thread[thread.length - 1];

  // A proposal arrives unscored; the pause stands in for Grab reading it.
  // Only the score waits — everything the organizer typed is shown at once.
  const scoring = !proposal.scores;

  useEffect(() => {
    if (!scoring) return;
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
  }, [scoring, proposal, dispatch]);

  // The component is keyed by id, so this runs once per proposal opened:
  // a reviewer moving to the next one should start at its header.
  useEffect(() => {
    root.current?.closest(".scroll-quiet")?.scrollTo({ top: 0 });
  }, []);

  const status = staffStatus[proposal.status];
  const track = TRACKS[reviewTrack(proposal)];
  const waiting = daysWaiting(proposal);
  const asks = counterAsks(proposal);
  const overdue = waiting >= 7 && proposal.status === "new";

  /** Records the decision, then hands the reviewer the next one waiting. */
  function decide(status: "approved" | "rejected") {
    dispatch({ type: "setStatus", id: proposal.id, status });
    onDecided?.(status);
  }

  /** Sends a counter-ask and moves the proposal into negotiation in one tap. */
  function askFor(text: string) {
    dispatch({ type: "sendMessage", proposalId: proposal.id, from: "staff", text });
    if (proposal.status === "new") {
      dispatch({ type: "setStatus", id: proposal.id, status: "negotiating" });
    }
    onOpenChat();
  }

  const total = proposal.scores ? totalScore(proposal.scores) : null;
  const insights = proposal.scores ? scoreInsights(proposal.scores) : [];

  return (
    <div ref={root} className="space-y-4">
      {/* Everything a decision needs, in one card: who and when, the fit
          score, the recommendation, and the three buttons. A reviewer
          should be able to act without scrolling once. */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start gap-4 p-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={track.tone} icon="clock">
                {track.label} · {track.sla}
              </Badge>
              <Badge tone={status.tone}>{status.label}</Badge>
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

            {/* Who, where and when — never hidden behind a loading state. */}
            <div className="mt-2 grid gap-1.5 text-[13px] text-ink-2 sm:grid-cols-2">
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

          {/* The headline number, beside the name rather than four
              sections below it. */}
          <div className="flex shrink-0 flex-col items-center gap-1">
            {total === null ? (
              <>
                <div className="h-[84px] w-[84px] animate-pulse rounded-full bg-muted-soft" />
                <p className="text-[11px] font-medium text-ink-4">Scoring…</p>
              </>
            ) : (
              <>
                <ScoreRing value={total} label="fit" size={84} />
                <p className="text-[12px] font-bold text-ink-2">{fitLabel(total)}</p>
              </>
            )}
          </div>
        </div>

        {/* What the tool suggests, stated once, right above the buttons. */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line bg-brand-soft/50 px-4 py-2.5 text-[12.5px]">
          <Icon name="sparkle" size={14} className="shrink-0 text-brand" />
          <span className="font-semibold text-brand-dark">
            {total === null ? "Reading the proposal…" : recommendation(total)}
          </span>
          <span className="text-ink-4">·</span>
          <span className="min-w-0 flex-1 text-ink-3">{track.note}</span>
        </div>

        {/* On a phone these live in a bar pinned to the bottom instead, so
            they stay in reach through the whole review. */}
        <div className="hidden flex-wrap gap-2 border-t border-line p-3.5 sm:flex">
          <Button disabled={scoring} icon="check" onClick={() => decide("approved")}>
            Approve
          </Button>
          <Button
            variant="secondary"
            disabled={scoring}
            icon="chat"
            onClick={() => dispatch({ type: "setStatus", id: proposal.id, status: "negotiating" })}
          >
            Negotiate
          </Button>
          <Button variant="danger" disabled={scoring} icon="x" onClick={() => decide("rejected")}>
            Decline
          </Button>
          <span className="tnum ml-auto self-center text-[11.5px] font-medium text-ink-4">
            {proposalRef(proposal.id)}
          </span>
        </div>
      </Card>

      {/* The trade, stated plainly: if Grab puts this in, this is what
          comes back. It is the question the team asks second. */}
      <section>
        <SectionTitle hint="In-kind sponsorship">The exchange</SectionTitle>
        <Card className="grid min-w-0 gap-3 p-4 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-canvas p-3.5">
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
        </Card>
      </section>

      {/* Why the score came out that way. The five bars are detail, so they
          stay folded until a reviewer disagrees with the number. */}
      {total !== null && (
        <section>
          <SectionTitle hint="Weighted across 5 criteria">Why this score</SectionTitle>
          <Card className="p-4">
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
                      it.kind === "strength" ? "text-brand" : "text-[#c05b5b]"
                    )}
                  />
                  {it.text}
                </li>
              ))}
            </ul>

            <button
              onClick={() => setShowBreakdown((v) => !v)}
              className="mt-3 flex items-center gap-1 text-[12px] font-semibold text-brand-dark"
            >
              {showBreakdown ? "Hide breakdown" : "Show full breakdown"}
              <Icon name={showBreakdown ? "chevron-up" : "chevron-down"} size={14} />
            </button>

            {showBreakdown && (
              <div className="mt-3 space-y-2.5 border-t border-line pt-3.5">
                {(Object.keys(SCORE_LABELS) as (keyof Scores)[]).map((key) => (
                  <div key={key}>
                    <div className="mb-1 flex items-baseline justify-between text-[12px]">
                      <span className="text-ink-2">
                        {SCORE_LABELS[key]}
                        <span className="ml-1.5 text-[11px] text-ink-4">
                          {Math.round(WEIGHTS[key] * 100)}% weight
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
            )}
          </Card>
        </section>
      )}

      {/* The document itself — one quiet row, flagged only while unread. */}
      <section>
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
            <p className="mt-0.5 text-[11.5px] text-ink-4">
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
      </section>

      {/* Promo performance */}
      {proposal.promo && (
        <section>
          <SectionTitle>Promo performance</SectionTitle>
          <Card className="p-4">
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
          </Card>
        </section>
      )}

      {/* What Grab can ask for in return — the gaps, turned into one-tap
          replies so negotiating does not mean writing a fresh email. */}
    

      <section>
        <SectionTitle hint={thread.length ? `${thread.length} messages` : undefined}>
          Conversation
        </SectionTitle>
        <button
          onClick={onOpenChat}
          className="flex w-full items-center gap-3 rounded-card border border-line bg-surface p-3.5 text-left shadow-soft transition-colors hover:border-brand-line"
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
      </section>

      {/* Phone: the decision travels with the reviewer. */}
      <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:hidden">
        <Button
          className="flex-1"
          disabled={scoring}
          icon="check"
          onClick={() => decide("approved")}
        >
          Approve
        </Button>
        <Button
          className="flex-1"
          variant="secondary"
          disabled={scoring}
          icon="chat"
          onClick={() => dispatch({ type: "setStatus", id: proposal.id, status: "negotiating" })}
        >
          Talk
        </Button>
        <Button
          className="flex-1"
          variant="danger"
          disabled={scoring}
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
